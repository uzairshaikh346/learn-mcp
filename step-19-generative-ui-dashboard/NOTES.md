# Step 19 Notes

Live `/mcp` URL: https://learn-mcp-step-19.m786uzair00.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/dME55sEbdVM

## What I built
- Added the intent-driven `show_sales_dashboard` MCP App tool (`src/index.ts`) with a `focus` parameter (`overview`, `products`, `customers`, `orders`) that combines `getSalesSummary` and `listOrders` in `withTenantTx`.
- Paired `show_sales_dashboard` with `ui://stockroom/sales-widget.html` (`src/widget.ts`) so Claude renders the interactive Stockroom Sales Dashboard.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How intent-driven Generative UI lets the model choose the right dashboard focus (`overview`, `products`, `customers`, `orders`) at runtime from one `show_sales_dashboard` tool.
- **What was hard and how I got past it:** Combining summary totals and recent orders in a single `withTenantTx` transaction so the dashboard stays consistent and tenant-isolated.
- **What I will learn next on your own:** How to add Stripe billing plans, usage limits, and directory listing in Step 20.
