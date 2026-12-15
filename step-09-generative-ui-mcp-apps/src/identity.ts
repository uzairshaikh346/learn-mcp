import { AsyncLocalStorage } from "node:async_hooks";
import { env } from "cloudflare:workers";

export type Identity = { userId: string; orgId: string; role: string };

const store = new AsyncLocalStorage<Identity>();

export const runWithIdentity = <T>(identity: Identity, fn: () => T): T => store.run(identity, fn);

// Tools call this. The identity always comes from the verified token, never from tool arguments.
export function currentIdentity(): Identity {
  const identity = store.getStore();
  if (!identity) throw new Error("No signed-in user for this request");
  return identity;
}

// Reads user and company from the verified token claims, then looks up the CURRENT role in D1,
// so a removed or demoted member loses access on the next call.
export async function resolveIdentity(claims: Record<string, unknown>): Promise<Identity | null> {
  const userId = typeof claims.sub === "string" ? claims.sub : null;
  const orgId = typeof claims.org_id === "string" ? claims.org_id : null;
  if (!userId || !orgId) return null;
  const row = await env.AUTH_DB.prepare(
    "SELECT role FROM member WHERE userId = ? AND organizationId = ?",
  )
    .bind(userId, orgId)
    .first<{ role: string }>();
  return row ? { userId, orgId, role: row.role } : null;
}