# Step 05 Notes

Live `/mcp` URL: https://learn-mcp-step-05.uzair-mcp.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/oPIO2NwrgWw

## What I built
- Connected the remote MCP server to Neon Postgres using `@neondatabase/serverless` while keeping Better Auth and session data in D1 (`AUTH_DB`).
- Created numbered SQL migrations (`sql/001_staging_flat.sql`, `sql/002_3nf_sales.sql`, `sql/003_seed_sales.sql`) to load a flat spreadsheet (`staging.flat_sales`) and a normalized 3NF schema (`customers`, `categories`, `products`, `orders`, `order_items`), each scoped by `org_id`.
- Replaced the KV notes tools with three read-only, fixed-SQL tools: `describe_schema`, `answer_business_question` (10 named queries), and `compare_designs` (showing city mismatches, price drift, and revenue totals).

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How 1NF, 2NF, and 3NF remove update anomalies by keeping each fact in one place, and why `order_items.unit_price_cents` is kept as an intentional copy so historical revenue never changes when catalog prices update.
- **What was hard and how I got past it:** Raw TCP `pg` hit connection errors on Cloudflare Workers without Hyperdrive, and `DATABASE_URL` had a formatting mismatch in the Worker secret. Switching to `@neondatabase/serverless` and syncing the clean `DATABASE_URL` from `.dev.vars` resolved it.
- **What I will learn next on your own:** How to use Cloudflare Hyperdrive and Postgres row-level security (RLS) in Step 6 so tenant isolation is enforced by the database itself.
