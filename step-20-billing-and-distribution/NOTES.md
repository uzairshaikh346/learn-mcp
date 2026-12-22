# Step 20 Notes

Live `/mcp` URL: https://learn-mcp-step-20.m786uzair00.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/g8EmIVDe4GA

## What I built
- Added Stripe test-mode billing plans (`free`, `pro`, `enterprise`) and usage limits in `src/billing.ts`.
- Registered `get_billing_plan` and admin-only `create_checkout_session` tools in `src/index.ts`.
- Added the directory listing (`LISTING.md`) describing Stockroom Sales Assistant's endpoint, auth, plans, and tools.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How to tie SaaS billing tiers and usage limits directly to the verified `orgId` and enforce admin-only billing changes on the server.
- **What was hard and how I got past it:** Keeping test-mode Stripe checkout sessions isolated from real keys and enforcing `403` for non-admin callers.
- **What I will learn next on your own:** How to build a complete, client-ready capstone MCP App (Stockroom Inventory) in Step 21.
