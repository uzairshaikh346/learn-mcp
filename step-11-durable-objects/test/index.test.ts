import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import worker, { handleMcpAs } from "../src/index";
import type { Identity } from "../src/identity";
import { getTenantSettings, tenantDoName, tenantEnvelope, tenantKvKey } from "../src/tenant";

const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;

const alice: Identity = { userId: "user-alice", orgId: "org-one", role: "member" };

async function rpc(who: Identity, method: string, params: Record<string, unknown>, name?: string) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "mcp-protocol-version": "2026-07-28",
    "mcp-method": method,
  };
  if (name) headers["mcp-name"] = name;
  const request = new Request("http://example.com/mcp", {
    method: "POST",
    headers,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientInfo": { name: "vitest", version: "1.0.0" },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  const res = await handleMcpAs(who, request, env, ctx);
  const raw = await res.text();
  const json = raw.trimStart().startsWith("{")
    ? raw
    : raw.split("\n").find((l) => l.startsWith("data:"))!.slice(5);
  return JSON.parse(json).result;
}

const callTool = (who: Identity, name: string, args: Record<string, unknown>) =>
  rpc(who, "tools/call", { name, arguments: args }, name);

it("unauthenticated /mcp returns 401 with resource_metadata", async () => {
  const res = await worker.fetch(
    new Request("http://example.com/mcp", { method: "POST" }) as never,
    env,
    ctx,
  );
  expect(res.status).toBe(401);
  expect(res.headers.get("www-authenticate")).toContain("resource_metadata=");
});

it("list_company_members refuses non-admin members", async () => {
  const res = await callTool(alice, "list_company_members", {});
  expect(res.isError).toBe(true);
  expect(res.content[0].text).toContain("403");
});

it("describe_schema returns staging and 3NF tables", async () => {
  const res = await callTool(alice, "describe_schema", {});
  expect(res.isError).toBeUndefined();
  const tables = new Set(
    (res.structuredContent.columns as Array<{ table_name: string }>).map((c) => c.table_name),
  );
  expect(tables.has("flat_sales")).toBe(true);
  expect(tables.has("customers")).toBe(true);
  expect(tables.has("categories")).toBe(true);
  expect(tables.has("products")).toBe(true);
  expect(tables.has("orders")).toBe(true);
  expect(tables.has("order_items")).toBe(true);
});

it("answer_business_question returns monthly_revenue and price_drift_check", async () => {
  const rev = await callTool(alice, "answer_business_question", { question: "monthly_revenue" });
  expect(rev.isError).toBeUndefined();
  expect(rev.structuredContent.rows.length).toBeGreaterThan(0);

  const drift = await callTool(alice, "answer_business_question", { question: "price_drift_check" });
  expect(drift.isError).toBeUndefined();
  expect(drift.structuredContent.rows.length).toBeGreaterThan(0);
});

it("compare_designs highlights customer_city_mismatch in flat_sales", async () => {
  const res = await callTool(alice, "compare_designs", { comparison: "customer_city_mismatch" });
  expect(res.isError).toBeUndefined();
  expect(res.structuredContent.flatAnomalies.length).toBeGreaterThan(0);
  expect(res.structuredContent.normalizedRows.length).toBe(3);
});

it("list_orders pages and get_sales_summary summarizes", async () => {
  const page1 = await callTool(alice, "list_orders", { limit: 2 });
  expect(page1.isError).toBeUndefined();
  expect(page1.structuredContent.orders.length).toBe(2);
  expect(page1.structuredContent.nextCursor).not.toBeNull();

  const summary = await callTool(alice, "get_sales_summary", { groupBy: "product" });
  expect(summary.isError).toBeUndefined();
  expect(summary.structuredContent.totals.total_orders).toBeGreaterThanOrEqual(5);
});

it("create_order is transactional and isolated by RLS across tenants", async () => {
  const bobOtherOrg: Identity = { userId: "user-bob", orgId: "org-two", role: "member" };

  const created = await callTool(bobOtherOrg, "create_order", {
    customerEmail: "buy@lahoremart.pk",
    items: [{ productName: "POS Touch Terminal", quantity: 2 }],
  });
  expect(created.isError).toBeUndefined();
  const ref = created.structuredContent.externalRef as string;

  const aliceOrders = await callTool(alice, "list_orders", { limit: 50 });
  const refs = (aliceOrders.structuredContent.orders as Array<{ external_ref: string }>).map(
    (o) => o.external_ref,
  );
  expect(refs).not.toContain(ref);
});

it("tenant helpers scope keys, DO names, and envelopes per org", () => {
  expect(tenantKvKey("org-a", "settings")).toBe("org:org-a:settings");
  expect(tenantDoName("org-a", "drafts")).toBe("org:org-a:drafts");
  const envA = tenantEnvelope("org-a", { action: "import" }, "user-1");
  expect(envA.orgId).toBe("org-a");
  expect(getTenantSettings("org-a").tier).toBe("shared");
  expect(getTenantSettings("ent-acme").tier).toBe("enterprise");
});

it("get_tenant_info returns verified tenant context", async () => {
  const res = await callTool(alice, "get_tenant_info", {});
  expect(res.isError).toBeUndefined();
  expect(res.structuredContent.orgId).toBe("org-one");
  expect(res.structuredContent.tier).toBe("shared");
});
