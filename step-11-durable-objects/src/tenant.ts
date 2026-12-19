export type IsolationTier = "shared" | "enterprise";

export interface TenantSettings {
  orgId: string;
  tier: IsolationTier;
  maxOrdersPerPage: number;
  allowBulkImport: boolean;
}

export interface TenantEnvelope<T> {
  orgId: string;
  userId?: string;
  sentAt: string;
  payload: T;
}

/**
 * Build a tenant-scoped KV key so no key can ever collide across companies.
 */
export function tenantKvKey(orgId: string, ...parts: string[]): string {
  if (!orgId) throw new Error("orgId is required for tenantKvKey");
  return ["org", orgId, ...parts].join(":");
}

/**
 * Build a tenant-scoped Durable Object name.
 */
export function tenantDoName(orgId: string, name: string): string {
  if (!orgId) throw new Error("orgId is required for tenantDoName");
  return `org:${orgId}:${name}`;
}

/**
 * Wrap any queue message, Workflow input, task, or event in a tenant envelope.
 */
export function tenantEnvelope<T>(
  orgId: string,
  payload: T,
  userId?: string,
): TenantEnvelope<T> {
  if (!orgId) throw new Error("orgId is required for tenantEnvelope");
  return {
    orgId,
    ...(userId ? { userId } : {}),
    sentAt: new Date().toISOString(),
    payload,
  };
}

export function getTenantSettings(orgId: string): TenantSettings {
  const tier: IsolationTier = orgId.startsWith("ent-") ? "enterprise" : "shared";
  return {
    orgId,
    tier,
    maxOrdersPerPage: tier === "enterprise" ? 50 : 25,
    allowBulkImport: tier === "enterprise",
  };
}
