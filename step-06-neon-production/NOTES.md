# Step 06 Notes

Live `/mcp` URL: https://learn-mcp-step-06.uzair-mcp.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/tGMCuK2xAGI

## What I built
- Added production data tools on Neon Postgres: `list_orders` (filters and cursor pagination), `get_sales_summary` (totals by month, product, or customer), and `create_order` (transactional write).
- Enforced fail-closed Row-Level Security (`FORCE ROW LEVEL SECURITY` with `NULLIF(current_setting('app.tenant_id', true), '')`) on every business table and created a least-privilege `stockroom_connector` role (`sql/004_rls_and_role.sql`).
- Scoped every database call in `withTenantTx(orgId, ...)` using `set_config('app.tenant_id', $1, true)` inside a transaction, and added cross-tenant RLS isolation tests in `test/index.test.ts`.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How `FORCE ROW LEVEL SECURITY` and transaction-local `set_config('app.tenant_id', $1, true)` make Postgres itself enforce tenant boundaries even if a query misses a `WHERE` clause, and how cursor pagination keeps tool responses within the model's context budget.
- **What was hard and how I got past it:** When `ensureOrgSeeded` ran inside `withTenantTx` with `app.tenant_id` set to a new org, RLS blocked reading the `demo-org` seed rows. Keeping `withTenantTx` focused on `set_config('app.tenant_id', $1, true)` and testing cross-tenant isolation across two orgs resolved it.
- **What I will learn next on your own:** How to structure multi-tenant isolation models (shared tables with RLS vs dedicated Neon databases per enterprise tenant) in Step 7.
