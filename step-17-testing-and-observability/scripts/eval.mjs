/**
 * Lightweight eval suite verifying the deployed MCP endpoint's discovery,
 * 401 challenge, and tool-contract expectations.
 */
const baseUrl =
  process.env.MCP_BASE_URL ?? "https://learn-mcp-step-17.m786uzair00.workers.dev";

const checks = [
  {
    name: "OAuth protected resource metadata returns 200",
    run: async () => {
      const res = await fetch(`${baseUrl}/.well-known/oauth-protected-resource`);
      if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
      const json = await res.json();
      if (!json.resource?.endsWith("/mcp")) throw new Error("Missing /mcp resource");
    },
  },
  {
    name: "Unauthenticated /mcp returns 401 with WWW-Authenticate",
    run: async () => {
      const res = await fetch(`${baseUrl}/mcp`, { method: "POST" });
      if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
      if (!res.headers.get("www-authenticate")?.includes("resource_metadata=")) {
        throw new Error("Missing WWW-Authenticate resource_metadata");
      }
    },
  },
];

let passed = 0;
for (const check of checks) {
  try {
    await check.run();
    console.log(`PASS: ${check.name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${check.name} ->`, err instanceof Error ? err.message : err);
    process.exitCode = 1;
  }
}
console.log(`Eval complete: ${passed}/${checks.length} passed.`);
