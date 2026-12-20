# Step 14 Notes

Live `/mcp` URL: https://learn-mcp-step-14.m786uzair00.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/V3FKO1gRnUc

## What I built
- Added MCP Tasks tools (`create_order_task` and `get_task_status`) in `src/index.ts` backed by `OrderWorkflow` (`env.ORDER_WORKFLOW`).
- Mapped Cloudflare Workflow states (`complete`, `errored`/`terminated`, running) to MCP Task states (`completed`, `failed`, `working`).

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How MCP Tasks decouple long-running tool calls from a single HTTP request by returning a `taskId` immediately and letting the client poll `get_task_status`, backed by a durable Cloudflare Workflow.
- **What was hard and how I got past it:** Hitting the Cloudflare Free plan's 10-D1-database limit and setting up a fresh Cloudflare account with its own `workers.dev` subdomain (`m786uzair00.workers.dev`).
- **What I will learn next on your own:** How to emit real-time progress and order events using the MCP Events extension in Step 15.
