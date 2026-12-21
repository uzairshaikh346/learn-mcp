# Step 17 Notes

Live `/mcp` URL: https://learn-mcp-step-17.m786uzair00.workers.dev/mcp

## Project defence
- Video link: [<add-your-recording-link>](https://youtu.be/7GqlQlyFbgM)

## What I built
- Added structured JSON request logging (`src/logger.ts`) with `traceId`, `orgId`, `method`, `path`, `status`, and `durationMs` (no secrets or PII) and enabled `observability: { enabled: true }` in `wrangler.jsonc`.
- Added `scripts/eval.mjs` (`npm run eval`) to verify OAuth discovery (`/.well-known/oauth-protected-resource`) and `401` `WWW-Authenticate` challenge on the live `/mcp` endpoint (2/2 passed).

## ChatGPT
Skipped for this step.

## Reflection
- **What I learned:** How structured JSON logs with a `traceId` and `orgId` make debugging live Worker calls fast without leaking sensitive tokens or user data.
- **What was hard and how I got past it:** Keeping observability logs clean and consistent across both authenticated and rejected `/mcp` requests.
- **What I will learn next on your own:** How to run a full production deploy and cross-client verification pass in Step 18.
