import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

async function callTool(name: string, args: Record<string, unknown>) {
  const res = await exports.default.fetch("http://example.com/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2026-07-28",
      "mcp-method": "tools/call",
      "mcp-name": name,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name,
        arguments: args,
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