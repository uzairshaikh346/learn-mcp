import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { env } from "cloudflare:workers";
import { z } from "zod";
import { getMigrations } from "better-auth/db/migration";
import { getAuth } from "./auth";
import { requireMcpAuth } from "@better-auth/mcp";
import { currentIdentity, resolveIdentity, runWithIdentity } from "./identity";
import type { Identity } from "./identity";
import { consentPage, signInPage } from "./pages";
import { withDb } from "./db";
import {
  answerBusinessQuestion,
  BUSINESS_QUESTIONS,
  compareDesigns,
  describeSchema,
  DESIGN_COMPARISONS,
} from "./sales";

const errorResult = (text: string) => ({
  isError: true as const,
  content: [{ type: "text" as const, text }],
});

function createServer() {
  const server = new McpServer({ name: "learn-mcp-step-05", version: "1.0.0" });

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
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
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
      return requireMcpAuth(
        getAuth(),
        async (req, claims) => {
          const identity = await resolveIdentity(claims as Record<string, unknown>);
          if (!identity) {
            return Response.json(
              { error: "You are not a member of the company this token was issued for." },
              { status: 403 },
            );
          }
          return runWithIdentity(identity, () => handler(req, env, ctx));
        },
        { resource: `${env.BETTER_AUTH_URL}/mcp` },
      )(request);
    }

    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
