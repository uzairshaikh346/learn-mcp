# Step 16 Notes

Live `/mcp` URL: https://learn-mcp-step-16.m786uzair00.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/D9kuNDZwWi4

## What I built
- Documented the server's threat model and mitigations in `SECURITY.md` (token/audience validation, identity from verified claims, forced RLS, prompt-injection boundaries, and secret hygiene).
- Added `recordAudit` and `listAuditLogs` to `UserState` (`src/user-state.ts`) and exposed the admin-only `list_audit_logs` tool in `src/index.ts`.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How layered defenses—audience-bound OAuth tokens, verified `orgId` resolution, forced RLS, and admin-only audit logs—protect an MCP server even when tool inputs are untrusted.
- **What was hard and how I got past it:** Auditing every boundary where untrusted text or missing role checks could leak data, and documenting each control in `SECURITY.md`.
- **What I will learn next on your own:** How to add automated evals, Workers runtime tests, and structured observability in Step 17.
