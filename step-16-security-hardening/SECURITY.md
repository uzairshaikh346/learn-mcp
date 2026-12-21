# Security Threat Model — Stockroom MCP Server

| Threat | Mitigation in this server |
| --- | --- |
| **Token replay / wrong audience** | `requireMcpAuth(..., { resource: `${env.BETTER_AUTH_URL}/mcp` })` verifies signature, issuer, audience, and expiry on every `/mcp` call. |
| **Tenant spoofing via tool args** | `orgId`, `userId`, and `role` come exclusively from `resolveIdentity(claims)` (`src/identity.ts`), never from tool arguments. |
| **Missing WHERE clause / SQL leak** | Fixed parameterized SQL only (`src/sales.ts`), plus `FORCE ROW LEVEL SECURITY` with fail-closed `NULLIF(current_setting('app.tenant_id', true), '')` inside `withTenantTx`. |
| **Prompt injection in stored text** | Passages and skills are returned as data; tools never execute dynamic SQL or shell commands from stored content. |
| **Unconfirmed bulk/write actions** | `enqueue_bulk_import` and `create_order` are logged to the tenant's audit stream (`list_audit_logs`, admin-only). |
| **Secrets in git / logs** | `.dev.vars` is git-ignored; `BETTER_AUTH_SECRET` and `DATABASE_URL` live in Wrangler secrets and are never logged. |
