import { McpServer } from "@modelcontextprotocol/server";
import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import { SALES_WIDGET_HTML } from "./widget";
import { createTestCheckoutSession, getPlanForOrg } from "./billing";
import { adjustStock, listInventory } from "./inventory";
import { getSkillForOrg, listSkillsForOrg } from "./skills";
import { createMcpHandler } from "agents/mcp/server";
import { env } from "cloudflare:workers";
import { z } from "zod";
import { getMigrations } from "better-auth/db/migration";
import { getAuth } from "./auth";
import { requireMcpAuth } from "@better-auth/mcp";
import { currentIdentity, resolveIdentity, runWithIdentity } from "./identity";
import type { Identity } from "./identity";
import { consentPage, signInPage } from "./pages";
import { withDb, withTenantTx } from "./db";
import { getTenantSettings, tenantDoName, tenantEnvelope } from "./tenant";
import { UserState } from "./user-state";
import { OrderWorkflow } from "./workflow";
import { logRequest } from "./logger";
export { OrderWorkflow, UserState };
import { addPassage, searchPassages } from "./search";
import {
  answerBusinessQuestion,
  BUSINESS_QUESTIONS,
  compareDesigns,
  createOrder,
  describeSchema,
  DESIGN_COMPARISONS,
  getSalesSummary,
  listOrders,
} from "./sales";

const errorResult = (text: string) => ({
  isError: true as const,
  content: [{ type: "text" as const, text }],
});

function createServer() {
  const server = new McpServer({ name: "learn-mcp-step-21", version: "1.0.0" });
  const widgetUri = "ui://stockroom/sales-widget.html";

  registerAppResource(
    server as never,
    "sales_widget",
    widgetUri,
    { description: "Interactive Stockroom sales summary widget" },
    async () => ({
      contents: [
        {
          uri: widgetUri,
          mimeType: RESOURCE_MIME_TYPE,
          text: SALES_WIDGET_HTML,
        },
      ],
    }),
  );

  server.registerTool(
    "list_inventory",
    {
      description:
        "List warehouse inventory items (SKU, name, warehouse, on_hand, reorder_point) for the signed-in company.",
      inputSchema: z.object({
        lowStockOnly: z.boolean().default(false).describe("Only return items at or below reorder_point"),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ lowStockOnly }) => {
      const { orgId } = currentIdentity();
      const items = await withTenantTx(orgId, (client) =>
        listInventory(client, orgId, lowStockOnly),
      );
      return {
        content: [{ type: "text" as const, text: JSON.stringify({ items }, null, 2) }],
        structuredContent: { items },
      };
    },
  );

  server.registerTool(
    "adjust_stock",
    {
      description:
        "Adjust on-hand inventory for a SKU by delta (positive to restock, negative to deduct) inside a tenant-scoped transaction.",
      inputSchema: z.object({
        sku: z.string().min(1).describe("SKU code, e.g. SKU-POS-02"),
        delta: z.number().int().min(-1000).max(1000).describe("Quantity change"),
      }),
      annotations: { destructiveHint: false },
    },
    async ({ sku, delta }) => {
      const { orgId } = currentIdentity();
      try {
        const updated = await withTenantTx(orgId, (client) =>
          adjustStock(client, orgId, sku, delta),
        );
        return {
          content: [{ type: "text" as const, text: JSON.stringify(updated, null, 2) }],
          structuredContent: updated,
        };
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : "Could not adjust stock.");
      }
    },
  );

  server.registerTool(
    "get_billing_plan",
    {
      description: "Return the signed-in company's current Stripe billing plan and usage limits.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const { orgId } = currentIdentity();
      const plan = getPlanForOrg(orgId);
      return {
        content: [{ type: "text" as const, text: JSON.stringify({ orgId, ...plan }, null, 2) }],
        structuredContent: { orgId, ...plan },
      };
    },
  );

  server.registerTool(
    "create_checkout_session",
    {
      description:
        "Create a Stripe test-mode checkout session to upgrade the signed-in company's plan (admin only).",
      inputSchema: z.object({
        targetPlan: z.enum(["pro", "enterprise"]).describe("Target plan to upgrade to"),
      }),
      annotations: { destructiveHint: false },
    },
    async ({ targetPlan }) => {
      const { orgId, role } = currentIdentity();
      if (role !== "admin" && role !== "owner") {
        return errorResult("403 Forbidden: only company admins can manage billing.");
      }
      const session = createTestCheckoutSession(orgId, targetPlan);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(session, null, 2) }],
        structuredContent: session,
      };
    },
  );

  registerAppTool(
    server as never,
    "show_sales_dashboard",
    {
      description:
        "Show the intent-driven Stockroom Sales Dashboard (overview KPIs, product/customer/month breakdown, and recent orders) for the signed-in user's company.",
      inputSchema: {
        focus: z.enum(["overview", "products", "customers", "orders"]).default("overview"),
      },
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri: widgetUri } },
    },
    async ({ focus }: { focus: "overview" | "products" | "customers" | "orders" }) => {
      const { orgId } = currentIdentity();
      const groupBy = focus === "customers" ? "customer" : focus === "overview" ? "month" : "product";
      const [summary, recent] = await withTenantTx(orgId, (client) =>
        Promise.all([
          getSalesSummary(client, orgId, groupBy),
          listOrders(client, orgId, { limit: 10 }),
        ]),
      );
      const dashboard = { focus, ...summary, recentOrders: recent.orders };
      return {
        content: [{ type: "text" as const, text: JSON.stringify(dashboard, null, 2) }],
        structuredContent: dashboard,
      };
    },
  );

  registerAppTool(
    server as never,
    "show_sales_widget",
    {
      description:
        "Show an interactive React sales summary widget for the signed-in user's company.",
      inputSchema: {
        groupBy: z.enum(["month", "product", "customer"]).default("product"),
      },
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri: widgetUri } },
    },
    async ({ groupBy }: { groupBy: "month" | "product" | "customer" }) => {
      const { orgId } = currentIdentity();
      const result = await withTenantTx(orgId, (client) =>
        getSalesSummary(client, orgId, groupBy),
      );
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );

  server.registerTool(
    "describe_schema",
    {
      description:
        "Inspect the Stockroom sales database schema (both the flat staging table and the normalized 3NF tables: customers, categories, products, orders, order_items), including columns and primary/foreign keys.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const schema = await withDb((client) => describeSchema(client));
      return {
        content: [{ type: "text", text: JSON.stringify(schema, null, 2) }],
        structuredContent: schema,
      };
    },
  );

  server.registerTool(
    "answer_business_question",
    {
      description:
        "Answer one of ten fixed business questions from the normalized 3NF sales tables for the signed-in user's company.",
      inputSchema: z.object({
        question: z.enum(BUSINESS_QUESTIONS).describe("Which named business question to run"),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ question }) => {
      const { orgId } = currentIdentity();
      const rows = await withDb((client) => answerBusinessQuestion(client, orgId, question));
      return {
        content: [{ type: "text", text: JSON.stringify({ question, rows }, null, 2) }],
        structuredContent: { question, rows },
      };
    },
  );

  server.registerTool(
    "compare_designs",
    {
      description:
        "Compare the flat staging.flat_sales table against the normalized 3NF tables to show update anomalies, price drift, or revenue totals for the signed-in user's company.",
      inputSchema: z.object({
        comparison: z.enum(DESIGN_COMPARISONS).describe("Which design comparison to run"),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ comparison }) => {
      const { orgId } = currentIdentity();
      const result = await withDb((client) => compareDesigns(client, orgId, comparison));
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );

  server.registerTool(
    "list_orders",
    {
      description:
        "List orders for the signed-in user's company with optional status/customer filters and cursor pagination.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).default(10).describe("Max orders per page"),
        cursor: z.number().int().positive().optional().describe("Pass nextCursor from previous page"),
        status: z.string().max(30).optional().describe("Filter by order status, e.g. completed"),
        customerEmail: z.string().email().optional().describe("Filter by customer email"),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ limit, cursor, status, customerEmail }) => {
      const { orgId } = currentIdentity();
      const result = await withTenantTx(orgId, (client) =>
        listOrders(client, orgId, { limit, cursor, status, customerEmail }),
      );
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );

  server.registerTool(
    "get_sales_summary",
    {
      description:
        "Return concise sales totals and a breakdown by month, product, or customer for the signed-in user's company.",
      inputSchema: z.object({
        groupBy: z.enum(["month", "product", "customer"]).default("month"),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ groupBy }) => {
      const { orgId } = currentIdentity();
      const result = await withTenantTx(orgId, (client) =>
        getSalesSummary(client, orgId, groupBy),
      );
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );

  server.registerTool(
    "create_order",
    {
      description:
        "Create a new order with one or more line items in a single transaction for the signed-in user's company.",
      inputSchema: z.object({
        customerEmail: z.string().email().describe("Existing customer email"),
        items: z
          .array(
            z.object({
              productName: z.string().min(1),
              quantity: z.number().int().min(1).max(1000),
            }),
          )
          .min(1)
          .max(20),
      }),
      annotations: { destructiveHint: false },
    },
    async ({ customerEmail, items }) => {
      const { orgId } = currentIdentity();
      try {
        const order = await withTenantTx(orgId, (client) =>
          createOrder(client, orgId, customerEmail, items),
        );
        return {
          content: [{ type: "text", text: JSON.stringify(order, null, 2) }],
          structuredContent: order,
        };
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : "Could not create order.");
      }
    },
  );

  server.registerTool(
    "add_passage",
    {
      description:
        "Embed and store a company knowledge passage in Neon pgvector (1024-dim bge-m3) scoped to the signed-in user's company.",
      inputSchema: z.object({
        source: z.string().min(1).max(120).describe("Document or policy source name"),
        title: z.string().min(1).max(160).describe("Short passage title"),
        content: z.string().min(1).max(4000).describe("Passage text"),
      }),
      annotations: { destructiveHint: false },
    },
    async ({ source, title, content }) => {
      const { orgId } = currentIdentity();
      const saved = await withTenantTx(orgId, (client) =>
        addPassage(client, orgId, { source, title, content }),
      );
      return {
        content: [{ type: "text", text: JSON.stringify(saved, null, 2) }],
        structuredContent: saved,
      };
    },
  );

  server.registerTool(
    "search_passages",
    {
      description:
        "Semantic search over the signed-in user's company passages using bge-m3 and pgvector. Cites matching passages or abstains if none meet the similarity threshold.",
      inputSchema: z.object({
        query: z.string().min(1).max(500).describe("Natural-language search query"),
        limit: z.number().int().min(1).max(10).default(5),
        minScore: z.number().min(0).max(1).default(0.45),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ query, limit, minScore }) => {
      const { orgId } = currentIdentity();
      const result = await withTenantTx(orgId, (client) =>
        searchPassages(client, orgId, query, { limit, minScore }),
      );
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );

  server.registerTool(
    "list_audit_logs",
    {
      description: "List recent security audit log entries for the signed-in user's company (admin only).",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).default(20),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ limit }) => {
      const { orgId, role } = currentIdentity();
      if (role !== "admin" && role !== "owner") {
        return errorResult("403 Forbidden: only company admins can view audit logs.");
      }
      const stub = env.USER_STATE.get(env.USER_STATE.idFromName(tenantDoName(orgId, "audit")));
      const logs = await stub.listAuditLogs(limit);
      return {
        content: [{ type: "text" as const, text: JSON.stringify({ logs }, null, 2) }],
        structuredContent: { logs },
      };
    },
  );

  server.registerTool(
    "emit_event",
    {
      description:
        "Emit a tenant-scoped Stockroom MCP event (e.g. order.created, inventory.low) into the company's event stream.",
      inputSchema: z.object({
        type: z.string().min(1).max(80).describe("Event type, e.g. order.created"),
        payload: z.record(z.string(), z.unknown()).default({}).describe("Event payload"),
      }),
      annotations: { destructiveHint: false },
    },
    async ({ type, payload }) => {
      const { orgId, userId } = currentIdentity();
      const stub = env.USER_STATE.get(env.USER_STATE.idFromName(tenantDoName(orgId, "events")));
      const event = await stub.recordEvent({
        id: crypto.randomUUID().slice(0, 8),
        type,
        orgId,
        payload: tenantEnvelope(orgId, payload, userId),
        createdAt: new Date().toISOString(),
      });
      return {
        content: [{ type: "text" as const, text: JSON.stringify(event, null, 2) }],
        structuredContent: event,
      };
    },
  );

  server.registerTool(
    "list_events",
    {
      description: "List recent tenant-scoped MCP events for the signed-in user's company.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).default(20),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ limit }) => {
      const { orgId } = currentIdentity();
      const stub = env.USER_STATE.get(env.USER_STATE.idFromName(tenantDoName(orgId, "events")));
      const events = await stub.listEvents(limit);
      return {
        content: [{ type: "text" as const, text: JSON.stringify({ events }, null, 2) }],
        structuredContent: { events },
      };
    },
  );

  server.registerTool(
    "create_order_task",
    {
      description:
        "Submit a long-running order creation job as an MCP Task backed by Cloudflare Workflows. Returns a taskId immediately.",
      inputSchema: z.object({
        customerEmail: z.string().email(),
        items: z
          .array(
            z.object({
              productName: z.string().min(1),
              quantity: z.number().int().min(1).max(1000),
            }),
          )
          .min(1)
          .max(20),
      }),
      annotations: { destructiveHint: false },
    },
    async ({ customerEmail, items }) => {
      const { orgId, userId } = currentIdentity();
      const instance = await env.ORDER_WORKFLOW.create({
        params: { orgId, userId, customerEmail, items },
      });
      return {
        content: [
          {
            type: "text" as const,
            text: `Created MCP Task ${instance.id} (status: working) for company ${orgId}. Call get_task_status with this taskId to check progress.`,
          },
        ],
        structuredContent: { taskId: instance.id, status: "working", orgId },
      };
    },
  );

  server.registerTool(
    "get_task_status",
    {
      description: "Get the current MCP Task status (working, completed, failed) and result by taskId.",
      inputSchema: z.object({
        taskId: z.string().min(1),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ taskId }) => {
      const instance = await env.ORDER_WORKFLOW.get(taskId);
      const wfStatus = await instance.status();
      const mcpStatus =
        wfStatus.status === "complete"
          ? "completed"
          : wfStatus.status === "errored" || wfStatus.status === "terminated"
            ? "failed"
            : "working";
      const result = { taskId, status: mcpStatus, workflowStatus: wfStatus.status, output: wfStatus.output };
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );

  server.registerTool(
    "start_order_workflow",
    {
      description:
        "Start a durable Cloudflare Workflow to validate and create an order in Neon Postgres.",
      inputSchema: z.object({
        customerEmail: z.string().email(),
        items: z
          .array(
            z.object({
              productName: z.string().min(1),
              quantity: z.number().int().min(1).max(1000),
            }),
          )
          .min(1)
          .max(20),
      }),
      annotations: { destructiveHint: false },
    },
    async ({ customerEmail, items }) => {
      const { orgId, userId } = currentIdentity();
      const instance = await env.ORDER_WORKFLOW.create({
        params: { orgId, userId, customerEmail, items },
      });
      return {
        content: [
          {
            type: "text" as const,
            text: `Started OrderWorkflow instance ${instance.id} for company ${orgId}.`,
          },
        ],
        structuredContent: { instanceId: instance.id, orgId },
      };
    },
  );

  server.registerTool(
    "get_workflow_status",
    {
      description: "Check the status and output of a durable OrderWorkflow instance by id.",
      inputSchema: z.object({
        instanceId: z.string().min(1),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ instanceId }) => {
      const instance = await env.ORDER_WORKFLOW.get(instanceId);
      const status = await instance.status();
      return {
        content: [{ type: "text" as const, text: JSON.stringify(status, null, 2) }],
        structuredContent: status as Record<string, unknown>,
      };
    },
  );

  server.registerTool(
    "enqueue_bulk_import",
    {
      description:
        "Queue a batch of orders for background import into Neon Postgres via Cloudflare Queues.",
      inputSchema: z.object({
        orders: z
          .array(
            z.object({
              customerEmail: z.string().email(),
              items: z.array(
                z.object({
                  productName: z.string().min(1),
                  quantity: z.number().int().min(1).max(1000),
                }),
              ),
            }),
          )
          .min(1)
          .max(50),
      }),
      annotations: { destructiveHint: false },
    },
    async ({ orders }) => {
      const { orgId, userId } = currentIdentity();
      const jobId = crypto.randomUUID().slice(0, 8);
      await env.IMPORT_QUEUE.send(
        tenantEnvelope(orgId, { jobId, orders }, userId),
      );
      return {
        content: [
          {
            type: "text" as const,
            text: `Queued bulk import job ${jobId} with ${orders.length} order(s) for company ${orgId}.`,
          },
        ],
        structuredContent: { queued: true, jobId, count: orders.length },
      };
    },
  );

  server.registerTool(
    "get_draft_order",
    {
      description: "Get the signed-in user's current draft order from their Durable Object.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const { orgId, userId } = currentIdentity();
      const stub = env.USER_STATE.get(env.USER_STATE.idFromName(tenantDoName(orgId, userId)));
      const draft = await stub.getDraft();
      return {
        content: [{ type: "text" as const, text: JSON.stringify({ draft }, null, 2) }],
        structuredContent: { draft },
      };
    },
  );

  server.registerTool(
    "update_draft_order",
    {
      description: "Save or update the signed-in user's draft order in their Durable Object.",
      inputSchema: z.object({
        customerEmail: z.string().email().optional(),
        items: z.array(
          z.object({
            productName: z.string().min(1),
            quantity: z.number().int().min(1).max(1000),
          }),
        ),
      }),
      annotations: { destructiveHint: false },
    },
    async ({ customerEmail, items }) => {
      const { orgId, userId } = currentIdentity();
      const stub = env.USER_STATE.get(env.USER_STATE.idFromName(tenantDoName(orgId, userId)));
      const rate = await stub.checkRateLimit();
      if (!rate.allowed) return errorResult("Rate limit exceeded. Try again in a minute.");
      const draft = await stub.updateDraft({ customerEmail, items });
      return {
        content: [{ type: "text" as const, text: JSON.stringify(draft, null, 2) }],
        structuredContent: draft,
      };
    },
  );

  server.registerTool(
    "clear_draft_order",
    {
      description: "Clear the signed-in user's draft order from their Durable Object.",
      inputSchema: z.object({}),
      annotations: { destructiveHint: true, idempotentHint: true },
    },
    async () => {
      const { orgId, userId } = currentIdentity();
      const stub = env.USER_STATE.get(env.USER_STATE.idFromName(tenantDoName(orgId, userId)));
      await stub.clearDraft();
      return {
        content: [{ type: "text" as const, text: "Draft order cleared." }],
        structuredContent: { cleared: true },
      };
    },
  );

  server.registerTool(
    "list_skills",
    {
      description:
        "List all shared and company-specific MCP skills available to the signed-in user's company.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const { orgId } = currentIdentity();
      const skills = listSkillsForOrg(orgId).map(({ id, scope, title, description }) => ({
        id,
        scope,
        title,
        description,
      }));
      return {
        content: [{ type: "text" as const, text: JSON.stringify(skills, null, 2) }],
        structuredContent: { skills },
      };
    },
  );

  server.registerTool(
    "get_skill",
    {
      description: "Read the full instructions of a shared or company-specific MCP skill by id.",
      inputSchema: z.object({
        id: z.string().min(1).describe("Skill id from list_skills"),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const { orgId } = currentIdentity();
      const skill = getSkillForOrg(orgId, id);
      if (!skill) {
        return errorResult(`Skill "${id}" not found. Call list_skills to see available skills.`);
      }
      return {
        content: [{ type: "text" as const, text: skill.instructions }],
        structuredContent: skill,
      };
    },
  );

  server.registerTool(
    "get_tenant_info",
    {
      description:
        "Return the signed-in user's resolved tenant context (orgId, role, isolation tier, and per-company limits).",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const { orgId, userId, role } = currentIdentity();
      const settings = getTenantSettings(orgId);
      const info = { userId, role, ...settings };
      return {
        content: [{ type: "text", text: JSON.stringify(info, null, 2) }],
        structuredContent: info,
      };
    },
  );

  server.registerTool(
    "list_company_members",
    {
      description: "List members of the signed-in user's company (admin only).",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const { orgId, role } = currentIdentity();
      if (role !== "admin" && role !== "owner") {
        return errorResult("403 Forbidden: only company admins can list company members.");
      }
      const { results } = await env.AUTH_DB.prepare(
        `SELECT u.id, u.name, u.email, m.role
         FROM member m JOIN user u ON u.id = m.userId
         WHERE m.organizationId = ? ORDER BY m.createdAt ASC`,
      )
        .bind(orgId)
        .all<{ id: string; name: string; email: string; role: string }>();
      return {
        content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
        structuredContent: { members: results },
      };
    },
  );

  return server;
}

const handler = createMcpHandler(createServer);

export function handleMcpAs(identity: Identity, request: Request, env: Env, ctx: ExecutionContext) {
  return runWithIdentity(identity, () => handler(request, env, ctx));
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Better Auth endpoints and the discovery documents under /.well-known
    if (url.pathname.startsWith("/api/auth") || url.pathname.startsWith("/.well-known/")) {
      return getAuth().handler(request);
    }
    if (url.pathname === "/sign-in") return signInPage();
    if (url.pathname === "/consent") return consentPage();

    // Dev-only: create the auth tables in the local D1 database.
    if (url.pathname === "/__migrate" && request.method === "POST") {
      if (!env.BETTER_AUTH_URL.startsWith("http://localhost")) {
        return new Response("Not found", { status: 404 });
      }
      const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(getAuth().options);
      await runMigrations();
      return Response.json({
        created: toBeCreated.map((t) => t.table),
        added: toBeAdded.map((t) => t.table),
      });
    }

    if (url.pathname === "/mcp") {
      const traceId = crypto.randomUUID().slice(0, 8);
      const started = Date.now();
      let orgId: string | undefined;
      const res = await requireMcpAuth(
        getAuth(),
        async (req, claims) => {
          const identity = await resolveIdentity(claims as Record<string, unknown>);
          if (!identity) {
            return Response.json(
              { error: "You are not a member of the company this token was issued for." },
              { status: 403 },
            );
          }
          orgId = identity.orgId;
          return runWithIdentity(identity, () => handler(req, env, ctx));
        },
        { resource: `${env.BETTER_AUTH_URL}/mcp` },
      )(request);
      logRequest({
        traceId,
        orgId,
        method: request.method,
        path: url.pathname,
        status: res.status,
        durationMs: Date.now() - started,
      });
      return res;
    }

    return new Response("Not found", { status: 404 });
  },
  async queue(batch, _env, _ctx) {
    for (const msg of batch.messages) {
      const envelope = msg.body as {
        orgId: string;
        payload: {
          jobId: string;
          orders: Array<{
            customerEmail: string;
            items: Array<{ productName: string; quantity: number }>;
          }>;
        };
      };
      try {
        await withTenantTx(envelope.orgId, async (client) => {
          for (const order of envelope.payload.orders) {
            await createOrder(client, envelope.orgId, order.customerEmail, order.items);
          }
        });
        msg.ack();
      } catch (err) {
        console.error("Bulk import failed", envelope.payload.jobId, err);
        msg.retry();
      }
    }
  },
} satisfies ExportedHandler<Env>;
