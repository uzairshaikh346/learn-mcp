import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

// Har request par ek NAYA server banta hai: koi shared state nahi.
function createServer() {
  const server = new McpServer({ name: "learn-mcp-step-01", version: "1.0.0" });

  server.registerTool(
    "greet",
    {
      description:
        "Greet a person by name. Use when the user asks to say hello to someone.",
      inputSchema: {
        name: z.string().min(1).max(100).describe("The person's name"),
      },
    },
    async ({ name }) => ({
      content: [{ type: "text", text: `Hello, ${name}! Welcome to Stockroom.` }],
    }),
  );

  server.registerTool(
    "get_time",
    {
      description:
        "Get the current date and time. Use for any 'what time is it' question. Optional IANA timezone, e.g. Asia/Karachi.",
      inputSchema: {
        timezone: z
          .string()
          .optional()
          .describe("IANA timezone name, e.g. Asia/Karachi. Defaults to UTC."),
      },
    },
    async ({ timezone }) => {
      const tz = timezone?.trim() || "UTC";
      try {
        const text = new Intl.DateTimeFormat("en-GB", {
          dateStyle: "full",
          timeStyle: "long",
          timeZone: tz,
        }).format(new Date());
        return { content: [{ type: "text", text: `${text} (${tz})` }] };
      } catch {
        // Model ko saaf, theek-karne-laiq error milta hai
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `Unknown timezone "${tz}". Use an IANA name such as "Asia/Karachi".`,
            },
          ],
        };
      }
    },
  );

  return server;
}

// Handler sirf ek baar banta hai, kyunke usme request ka data nahi hota.
const handler = createMcpHandler(createServer);

export default {
  fetch(request, env, ctx) {
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;