# Step 13 Notes

Live `/mcp` URL: https://learn-mcp-step-13.uzair-mcp.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/9D-EYU5umq8

## What I built
- Added `OrderWorkflow` (`src/workflow.ts`) using Cloudflare Workflows (`WorkflowEntrypoint`) with two durable steps: `validate-order` and `create-order-in-neon` (running inside `withTenantTx(orgId, ...)`).
- Bound `ORDER_WORKFLOW` in `wrangler.jsonc` and exported `OrderWorkflow` from `src/index.ts`.
- Added `start_order_workflow` and `get_workflow_status` tools so Claude can start durable order jobs and inspect their status.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How Cloudflare Workflows break long-running jobs into durable, retriable `step.do(...)` checkpoints while keeping `orgId` scoped from the verified OAuth token.
- **What was hard and how I got past it:** Passing `orgId` into `OrderWorkflowParams` and running the Neon write inside `withTenantTx(orgId, ...)` so row-level security still applies inside each workflow step.
- **What I will learn next on your own:** How to expose long-running Workflows through the MCP Tasks protocol in Step 14.
