import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

async function callGreet(name: string) {
  const res = await exports.default.fetch("http://example.com/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2026-07-28",
      "mcp-method": "tools/call",
      "mcp-name": "greet",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "greet",
        arguments: { name },
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientInfo": { name: "vitest", version: "1.0.0" },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  const raw = await res.text();
  // Jawab seedha JSON ho sakta hai ya SSE ki ek "data:" line
  const json = raw.trimStart().startsWith("{")
    ? raw
    : raw.split("\n").find((l) => l.startsWith("data:"))!.slice(5);
  return JSON.parse(json);
}

it("20 concurrent greet calls never mix up names", async () => {
  const names = Array.from({ length: 20 }, (_, i) => `User${i}`);
  const replies = await Promise.all(names.map(callGreet));
  console.log(JSON.stringify(replies[0]));
  replies.forEach((reply, i) => {
    expect(reply.result.content[0].text).toContain(names[i]);
  });
});