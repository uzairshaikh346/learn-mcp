# Step 10 Notes

Live `/mcp` URL: https://learn-mcp-step-10.uzair-mcp.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/Ld0NWHWaOJU

## What I built
- Added `src/skills.ts` exposing a shared skill (`stockroom-sales-analyst`) plus a per-company skill (`company-pricing-rules`) scoped to `orgId`.
- Registered `list_skills` and `get_skill` tools in `src/index.ts` so Claude can discover and read both shared and company-specific instructions at runtime.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How exposing domain workflows and company rules as MCP skills keeps prompt instructions out of the client and scoped per tenant.
- **What was hard and how I got past it:** Making sure per-company skills are resolved from the verified `orgId` rather than a client-supplied parameter.
- **What I will learn next on your own:** How to manage per-user state (draft orders and rate limits) with Cloudflare Durable Objects in Step 11.
