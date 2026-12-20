# Step 12 Notes

Live `/mcp` URL: https://learn-mcp-step-12.uzair-mcp.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/tsZPxGiCxp0

## What I built
- Created the `learn-mcp-step-12-imports` Cloudflare Queue and bound it as `IMPORT_QUEUE` (producer + consumer) in `wrangler.jsonc`.
- Added the `enqueue_bulk_import` tool in `src/index.ts`, wrapping each batch in `tenantEnvelope(orgId, ...)` so the consumer always knows which company owns the job.
- Implemented the `queue` consumer handler to process each batch inside `withTenantTx(envelope.orgId, ...)` and call `createOrder` with `msg.ack()` / `msg.retry()`.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How Cloudflare Queues decouple slow bulk imports from the MCP tool response, while `tenantEnvelope` preserves tenant isolation across async boundaries.
- **What was hard and how I got past it:** Ensuring the queue consumer runs every order write inside `withTenantTx(envelope.orgId, ...)` so row-level security still applies in background execution.
- **What I will learn next on your own:** How to orchestrate multi-step durable jobs with Cloudflare Workflows in Step 13.
