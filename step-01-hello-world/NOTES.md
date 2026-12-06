# Step 01 Notes

MCP URL: https://learn-mcp-step-01.uzair-mcp.workers.dev/mcp

## What I built
A remote MCP server on Cloudflare Workers with two tools, greet and get_time,
served at /mcp with createMcpHandler. A new McpServer is built on every request,
so nothing is shared between users.

## How to run, test and deploy
- npm install
- npm run dev      (local, http://localhost:8787/mcp)
- npm test         (20 concurrent calls)
- npm run typecheck
- npm run deploy

## Practice
Practice: 1 _, 2 _, 3 _, 4 _, 5 _, 6 _, 7 _, 8 _, 9 _, 10 _

## Reflection
- What I learned: how to run mcp and deploy through wrangler
- What was hard and how I got past it: nothing was hard
- What I will learn next on your own: how mcp work on real world applications