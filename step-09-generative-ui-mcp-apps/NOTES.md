# Step 09 Notes

Live `/mcp` URL: https://learn-mcp-step-09.uzair-mcp.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/UOseNkp6N3o

## What I built
- Added an interactive React sales summary widget (`src/widget.ts`) using `@modelcontextprotocol/ext-apps/server` (`registerAppResource` for `ui://stockroom/sales-widget.html` and `registerAppTool` for `show_sales_widget`).
- Wired `show_sales_widget` to `getSalesSummary` under `withTenantTx` so the widget displays tenant-scoped totals and breakdowns by product, month, or customer.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How MCP Apps (`@modelcontextprotocol/ext-apps`) pair a `ui://` HTML resource with a tool's `_meta.ui.resourceUri` so Claude renders an interactive React UI directly from `structuredContent`.
- **What was hard and how I got past it:** Matching the TypeScript types for `registerAppTool` (`type: "text" as const`) and keeping the widget self-contained without breaking the Worker bundle.
- **What I will learn next on your own:** How to expose reusable domain skills over MCP (shared + per-company skills) in Step 10.
