# Step 07 Notes

Live `/mcp` URL: https://learn-mcp-step-07.uzair-mcp.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/747Q32FRJjE

## What I built
- Documented the multi-tenant isolation decision in `TENANCY.md` (shared schema + forced RLS for standard tenants, dedicated Neon database for enterprise tier).
- Added tenant-scoped helpers in `src/tenant.ts` (`tenantKvKey`, `tenantDoName`, `tenantEnvelope`, `getTenantSettings`) so every KV key, Durable Object name, queue message, Workflow, task, and event carries `orgId`.
- Added the `get_tenant_info` tool returning the verified `orgId`, `userId`, `role`, isolation tier, and per-company limits, and verified cross-tenant isolation in `test/index.test.ts` (9/9 tests passing).

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How to design multi-tenancy as a shared architecture across auth, database routing, KV keys, and background envelopes, rather than just filtering SQL queries.
- **What was hard and how I got past it:** Keeping `orgId` strictly sourced from the verified OAuth token while still giving each tenant its own settings and limits. Centralizing `getTenantSettings` and the scoping helpers in `src/tenant.ts` kept `src/index.ts` clean.
- **What I will learn next on your own:** How to add semantic search over company passages using `pgvector` on Neon and `bge-m3` embeddings on Workers AI in Step 8.
