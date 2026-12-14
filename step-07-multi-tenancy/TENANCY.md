# Tenancy Decision Record — Stockroom MCP Server

## Isolation Models Compared

| Dimension | Shared Schema + RLS | Schema per Tenant | Dedicated Database per Tenant |
| --- | --- | --- | --- |
| **Isolation** | Row-level (`FORCE ROW LEVEL SECURITY` + `app.tenant_id` per transaction) | Schema-level (`search_path`) | Physical database / Neon project |
| **Cost** | Lowest (shared compute & storage) | Medium (catalog bloat at scale) | Highest (separate compute/storage) |
| **Migrations** | Single migration for all tenants | Must loop over every tenant schema | Must run per dedicated database |
| **Noisy neighbours** | Shared pool; mitigated by pagination & limits | Shared pool | Isolated compute |
| **Compliance** | Strong with forced RLS + fail-closed policy | Moderate | Strongest (data residency / audit) |

## Stockroom's Choice

- **Standard tier (default):** Shared Neon Postgres tables with `org_id` on every row, `FORCE ROW LEVEL SECURITY`, and `set_config('app.tenant_id', $1, true)` inside every transaction.
- **Enterprise tier:** Dedicated Neon database routed by `orgId` behind the same `src/db.ts` data layer, so tools never know or choose which database they hit.
- **Identity & state:** `orgId` is resolved exclusively from the verified OAuth token (`src/identity.ts`), never from tool arguments, and every KV key, Durable Object name, queue message, Workflow run, task, and event is scoped via `src/tenant.ts` helpers.
