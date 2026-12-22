# Step 21 Capstone Notes — Stockroom Inventory

Live `/mcp` URL: https://learn-mcp-step-21.m786uzair00.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/q5uapoAAy6Y

## What I built
- Built the **Stockroom Inventory** capstone MCP App on top of the full Agent Factory Stack (Better Auth + D1, Neon Postgres with `FORCE ROW LEVEL SECURITY`, Workers AI `bge-m3` + `pgvector`, Durable Objects, Queues, Workflows, MCP Apps React UI, structured logging, and Stripe test-mode billing).
- Added `sql/006_inventory.sql` (`inventory_items` table under forced RLS) and `src/inventory.ts` (`listInventory`, `adjustStock`) exposed via `list_inventory` and `adjust_stock` tools.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How all pieces of the Agent Factory Stack—OAuth identity, forced RLS, Durable Objects, Queues, Workflows, and Generative UI—fit together into a single multi-tenant product.
- **What was hard and how I got past it:** Adding a new domain (`inventory_items`) with its own RLS policy and tenant-scoped seeding while keeping all existing sales, search, and billing tools working seamlessly.
- **What I will learn next on your own:** Preparing for the PCDV-F Connector Exam and CCDV-F 1.1 in Steps 22 to 24.
