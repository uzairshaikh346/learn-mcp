import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import { handleMcpAs } from "../src/index";
import type { Identity } from "../src/identity";

const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;

const alice: Identity = { userId: "user-alice", orgId: "org-one", role: "member" };
const bob: Identity = { userId: "user-bob", orgId: "org-one", role: "member" };
const carol: Identity = { userId: "user-carol", orgId: "org-two", role: "admin" };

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

it("20 concurrent create_note calls keep their own titles", async () => {
  const titles = Array.from({ length: 20 }, (_, i) => `Note ${i}`);
  const results = await Promise.all(
    titles.map((title) => callTool(alice, "create_note", { title, body: "test body" })),
  );
  results.forEach((r, i) => expect(r.structuredContent.title).toBe(titles[i]));
}, 30000);

it("get_note on a missing id gives a recoverable error", async () => {
  const r = await callTool(alice, "get_note", { id: "does-not-exist" });
  expect(r.isError).toBe(true);
  expect(r.content[0].text).toContain("list_notes");
});

it("a created note can be listed and read as a resource", async () => {
  const created = await callTool(alice, "create_note", {
    title: "Resource test",
    body: "price list on Friday",
  });
  const uri = `note://${created.structuredContent.id}`;

  const list = await rpc(alice, "resources/list", {});
  expect(list.resources.some((r: { uri: string }) => r.uri === uri)).toBe(true);

  const read = await rpc(alice, "resources/read", { uri }, uri);
  expect(read.contents[0].text).toContain("price list on Friday");
});

it("the summarize_notes prompt is listed and returns messages", async () => {
  const list = await rpc(alice, "prompts/list", {});
  expect(list.prompts.some((p: { name: string }) => p.name === "summarize_notes")).toBe(true);

  const got = await rpc(alice, "prompts/get", { name: "summarize_notes", arguments: { tag: "pricing" } }, "summarize_notes");
  expect(got.messages[0].content.text).toContain("pricing");
});

it("one user cannot read, list or delete another user's note", async () => {
  const created = await callTool(alice, "create_note", { title: "Alice secret", body: "only for Alice" });
  const id = created.structuredContent.id;

  // Same company, different user: guessing the id must not work.
  const read = await callTool(bob, "get_note", { id });
  expect(read.isError).toBe(true);

  const list = await callTool(bob, "list_notes", { limit: 50 });
  expect(list.structuredContent.notes.some((n: { id: string }) => n.id === id)).toBe(false);

  const del = await callTool(bob, "delete_note", { id });
  expect(del.isError).toBe(true);

  // The note is still there for its owner.
  const still = await callTool(alice, "get_note", { id });
  expect(still.structuredContent.body).toBe("only for Alice");
});

it("a user in another company cannot read the note either", async () => {
  const created = await callTool(alice, "create_note", { title: "Company one note", body: "org one only" });
  const read = await callTool(carol, "get_note", { id: created.structuredContent.id });
  expect(read.isError).toBe(true);
});

it("a member cannot call the admin-only list_company_members tool", async () => {
  const r = await callTool(alice, "list_company_members", {});
  expect(r.isError).toBe(true);
  expect(r.content[0].text).toContain("403");
});