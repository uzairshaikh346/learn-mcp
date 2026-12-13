import { Client } from "@neondatabase/serverless";
import { env } from "cloudflare:workers";

/**
 * Run a database operation with a short-lived pg Client bound to the current request.
 */
export async function withDb<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const raw = env.DATABASE_URL
    .trim()
    .replace(/^DATABASE_URL\s*=\s*/i, "")
    .replace(/^psql\s+/i, "")
    .replace(/^["']|["']$/g, "");
  const client = new Client({ connectionString: raw });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}
