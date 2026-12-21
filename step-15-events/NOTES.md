# Step 15 Notes

Live `/mcp` URL: https://learn-mcp-step-15.m786uzair00.workers.dev/mcp

## Project defence
- Video link: https://youtu.be/i0vaLKgsE_Q

## What I built
- Added `recordEvent` and `listEvents` to `UserState` Durable Object (`src/user-state.ts`) so each company has its own isolated event stream (`tenantDoName(orgId, "events")`).
- Registered `emit_event` and `list_events` tools in `src/index.ts`, wrapping every event payload in `tenantEnvelope(orgId, payload, userId)`.

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How tenant-scoped event streams let an MCP server record and replay domain events (`order.created`, `inventory.low`) without leaking events across companies.
- **What was hard and how I got past it:** Keeping the event log bounded (latest 50 events) and scoped per company inside Durable Object storage using `tenantDoName(orgId, "events")`.
- **What I will learn next on your own:** How to harden the server against prompt injection, token replay, and missing confirmations in Step 16.
