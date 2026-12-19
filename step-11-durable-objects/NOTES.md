# Step 11 Notes

Live `/mcp` URL: https://learn-mcp-step-11.uzair-mcp.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/UMDFZQfQDfw

## What I built
- Added the `UserState` Durable Object (`src/user-state.ts`) with SQLite-backed storage and bound it as `USER_STATE` in `wrangler.jsonc`.
- Scoped each user's Durable Object instance using `tenantDoName(orgId, userId)` so draft orders and rate-limit buckets are isolated per user and company.
- Added `get_draft_order`, `update_draft_order` (with per-user rate limiting), and `clear_draft_order` tools in `src/index.ts`.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How Durable Objects give each user a single-writer, strongly consistent state store on Cloudflare Workers without needing a round-trip to Postgres for ephemeral draft state or rate limits.
- **What was hard and how I got past it:** Naming the Durable Object instance with `tenantDoName(orgId, userId)` so two users in different companies—or even the same user across two companies—never share state.
- **What I will learn next on your own:** How to offload bulk imports to background workers using Cloudflare Queues in Step 12.
