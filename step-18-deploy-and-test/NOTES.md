# Step 18 Notes

Live `/mcp` URL: https://learn-mcp-step-18.m786uzair00.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/R7kkwDtG-9s

## What I built
- Deployed the full production Stockroom MCP server (`learn-mcp-step-18`) with D1 auth, Neon Postgres (3NF + pgvector), Durable Objects, Queues, Workflows, MCP Apps widget, and structured observability.
- Verified production OAuth discovery and `401` challenge with `npm run eval` (`2/2 passed`) and tested end-to-end in Claude.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How to verify a production deployment across OAuth discovery, database queries, and tool calls from a real client before shipping.
- **What was hard and how I got past it:** Keeping every step's Worker, D1 database, Queue, and Workflow isolated so earlier steps stay live while testing production.
- **What I will learn next on your own:** How to build a full intent-driven generative UI sales dashboard in Step 19.
