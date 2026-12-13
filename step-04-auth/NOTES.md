# Step 04 Notes

Live `/mcp` URL: https://learn-mcp-step-04.uzair-mcp.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/dM6ObeqfovM

## What I built
- Added OAuth 2.1 authentication with Better Auth (`@better-auth/mcp`, `@better-auth/cimd`, `jwt`, and `organization` plugins) backed by Cloudflare D1 (`AUTH_DB`).
- Scoped all notes in Workers KV under `org:<orgId>:user:<userId>:note:<noteId>` so each user only sees their own notes within their company.
- Added the admin-only `list_company_members` tool, which returns a `403` when called by a non-admin member.

## Issues I ran into and fixed
- **Live 500 (`error code: 1101`):** `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` were not set on the deployed Worker yet, and the remote D1 database did not have the Better Auth tables. Fixed by setting both secrets with `wrangler secret put` and applying the exported D1 schema migration to `--remote`.
- **Claude CIMD registration error:** Claude could not register automatically because `@better-auth/cimd` was installed but not wired into `plugins` in `src/auth.ts`. Adding `cimd({ fetchClientMetadataResource: (url) => fetch(url) })` and redeploying fixed discovery (`client_id_metadata_document_supported: true`), and Claude connected cleanly.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How MCP OAuth 2.1 discovery works (`/.well-known/oauth-protected-resource`), how Better Auth handles CIMD for clients like Claude, and how to bind tool access to a verified user and company role instead of trusting tool arguments.
- **What was hard and how I got past it:** Debugging the live `1101` errors on Cloudflare Workers was tricky because local tests passed. Using `wrangler tail` showed the exact causes—missing remote secrets, missing remote D1 tables, and the missing `cimd()` plugin—which made each fix straightforward.
- **What I will learn next on your own:** How to move business data out of Workers KV into Neon Postgres with proper relational tables and row-level security in Step 5.
