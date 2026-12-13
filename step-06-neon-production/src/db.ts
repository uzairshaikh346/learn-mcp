import { Client } from "@neondatabase/serverless";
import { env } from "cloudflare:workers";

function getConnectionString(): string {
  const hyperdrive = (env as unknown as { HYPERDRIVE?: { connectionString: string } }).HYPERDRIVE;
  if (hyperdrive?.connectionString) {
    return hyperdrive.connectionString;
  }
  return env.DATABASE_URL
    .trim()
    .replace(/^DATABASE_URL\s*=\s*/i, "")
    .replace(/^psql\s+/i, "")
    .replace(/^["']|["']$/g, "");
}

/**
 * Run a database operation with a short-lived Client bound to the current request.
 */
export async function withDb<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: getConnectionString() });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/**
 * Run a database operation inside a transaction scoped to one tenant (orgId)
 * using set_config('app.tenant_id', $1, true) and the least-privilege role.
 */
export async function withTenantTx<T>(
  orgId: string,
  fn: (client: Client) => Promise<T>,
): Promise<T> {
  return withDb(async (client) => {
    await client.query("BEGIN");
    try {
      await client.query("SELECT set_config('app.tenant_id', $1, true)", [orgId]);
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  });
}
