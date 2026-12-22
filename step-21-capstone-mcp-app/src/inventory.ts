import type { Client } from "@neondatabase/serverless";

export async function ensureInventorySeeded(client: Client, orgId: string): Promise<void> {
  if (orgId === "demo-org") return;
  const existing = await client.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM inventory_items WHERE org_id = $1",
    [orgId],
  );
  if (Number(existing.rows[0]?.count ?? "0") > 0) return;

  await client.query(
    `INSERT INTO inventory_items (org_id, sku, name, warehouse, on_hand, reorder_point)
     SELECT $1, sku, name, warehouse, on_hand, reorder_point
     FROM inventory_items WHERE org_id = 'demo-org'
     ON CONFLICT (org_id, sku) DO NOTHING`,
    [orgId],
  );
}

export async function listInventory(
  client: Client,
  orgId: string,
  lowStockOnly = false,
) {
  await ensureInventorySeeded(client, orgId);
  const res = await client.query<{
    id: number;
    sku: string;
    name: string;
    warehouse: string;
    on_hand: number;
    reorder_point: number;
  }>(
    `SELECT id, sku, name, warehouse, on_hand, reorder_point
     FROM inventory_items
     WHERE org_id = $1 ${lowStockOnly ? "AND on_hand <= reorder_point" : ""}
     ORDER BY sku ASC`,
    [orgId],
  );
  return res.rows;
}

export async function adjustStock(
  client: Client,
  orgId: string,
  sku: string,
  delta: number,
) {
  await ensureInventorySeeded(client, orgId);
  const res = await client.query<{
    id: number;
    sku: string;
    name: string;
    warehouse: string;
    on_hand: number;
    reorder_point: number;
  }>(
    `UPDATE inventory_items
     SET on_hand = on_hand + $3, updated_at = NOW()
     WHERE org_id = $1 AND sku = $2 AND (on_hand + $3) >= 0
     RETURNING id, sku, name, warehouse, on_hand, reorder_point`,
    [orgId, sku, delta],
  );
  if (res.rows.length === 0) {
    throw new Error(`Cannot adjust stock for SKU "${sku}" (not found or insufficient stock).`);
  }
  return res.rows[0]!;
}
