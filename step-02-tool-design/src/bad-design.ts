// Jaan boojh kar BURA design. Ye kabhi register nahi hota.
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

export function registerBadTool(server: McpServer) {
  server.registerTool(
    "do_note", // vague naam, koi description nahi
    { inputSchema: z.object({ a: z.string(), b: z.any().optional(), c: z.string().optional() }) },
    async (args) => ({ content: [{ type: "text" as const, text: JSON.stringify(args) }] }),
  );
}