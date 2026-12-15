# Step 08 Notes

Live `/mcp` URL: https://learn-mcp-step-08.uzair-mcp.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/hTlocH7-rMA

## What I built
- Enabled `pgvector` on Neon (`sql/005_pgvector_passages.sql`) with a `passages` table storing 1,024-dimension `@cf/baai/bge-m3` embeddings under `FORCE ROW LEVEL SECURITY`.
- Added the `AI` binding in `wrangler.jsonc` and implemented `add_passage` and `search_passages` in `src/search.ts` and `src/index.ts`.
- Enforced cite-or-abstain behavior in `search_passages`: queries that fall below `minScore` (0.45) abstain instead of guessing.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How to store vector embeddings in the same Postgres database and under the same row-level security as business tables, and how a similarity threshold (`minScore`) prevents hallucinated answers when no passage matches.
- **What was hard and how I got past it:** Formatting the 1,024-dimension float array as a Postgres `vector` literal (`[x,y,...]::vector`) cleanly inside parameterized queries while keeping all queries scoped to `withTenantTx`.
- **What I will learn next on your own:** How to build interactive React widgets for MCP tools using `@modelcontextprotocol/ext-apps` in Step 9.
