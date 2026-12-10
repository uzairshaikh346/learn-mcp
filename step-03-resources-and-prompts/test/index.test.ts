import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

async function rpc(method: string, params: Record<string, unknown>, name?: string) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "mcp-protocol-version": "2026-07-28",
    "mcp-method": method,
  };
  if (name) headers["mcp-name"] = name;
  const res = await exports.default.fetch("http://example.com/mcp", {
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
  const raw = await res.text();
  const json = raw.trimStart().startsWith("{")
    ? raw
    : raw.split("\n").find((l) => l.startsWith("data:"))!.slice(5);
  return JSON.parse(json).result;
}

const callTool = (name: string, args: Record<string, unknown>) =>
  rpc("tools/call", { name, arguments: args }, name);

it("20 concurrent create_note calls keep their own titles", async () => {
  const titles = Array.from({ length: 20 }, (_, i) => `Note ${i}`);
  const results = await Promise.all(
    titles.map((title) => callTool("create_note", { title, body: "test body" })),
  );
  results.forEach((r, i) => expect(r.structuredContent.title).toBe(titles[i]));
});

it("get_note on a missing id gives a recoverable error", async () => {
  const r = await callTool("get_note", { id: "does-not-exist" });
  expect(r.isError).toBe(true);
  expect(r.content[0].text).toContain("list_notes");
});

it("a created note can be listed and read as a resource", async () => {
  const created = await callTool("create_note", {
    title: "Resource test",
    body: "price list on Friday",
  });
  const uri = `note://${created.structuredContent.id}`;

  const list = await rpc("resources/list", {});
  expect(list.resources.some((r: { uri: string }) => r.uri === uri)).toBe(true);

  const read = await rpc("resources/read", { uri }, uri);
  expect(read.contents[0].text).toContain("price list on Friday");
});

it("the summarize_notes prompt is listed and returns messages", async () => {
  const list = await rpc("prompts/list", {});
  expect(list.prompts.some((p: { name: string }) => p.name === "summarize_notes")).toBe(true);

  const got = await rpc("prompts/get", { name: "summarize_notes", arguments: { tag: "pricing" } }, "summarize_notes");
  expect(got.messages[0].content.text).toContain("pricing");
});