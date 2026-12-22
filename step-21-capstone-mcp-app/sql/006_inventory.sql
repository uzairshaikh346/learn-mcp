-- Step 21 Capstone: Stockroom Inventory table under forced RLS.

CREATE TABLE IF NOT EXISTS inventory_items (
  id SERIAL PRIMARY KEY,
  org_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  warehouse TEXT NOT NULL,
  on_hand INTEGER NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reorder_point INTEGER NOT NULL DEFAULT 10 CHECK (reorder_point >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (org_id, sku)
);

CREATE INDEX IF NOT EXISTS idx_inventory_org ON inventory_items(org_id);

ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON inventory_items;
CREATE POLICY tenant_isolation ON inventory_items
  USING (org_id = NULLIF(current_setting('app.tenant_id', true), ''))
  WITH CHECK (org_id = NULLIF(current_setting('app.tenant_id', true), ''));

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE inventory_items TO stockroom_connector;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO stockroom_connector;

INSERT INTO inventory_items (org_id, sku, name, warehouse, on_hand, reorder_point) VALUES
  ('demo-org', 'SKU-SCAN-01', 'Barcode Scanner Pro', 'Karachi-Main', 42, 15),
  ('demo-org', 'SKU-POS-02', 'POS Touch Terminal', 'Lahore-Hub', 8, 10),
  ('demo-org', 'SKU-ROLL-03', 'Thermal Receipt Roll (50pk)', 'Karachi-Main', 120, 30),
  ('demo-org', 'SKU-LBL-04', 'Shipping Labels (1000pk)', 'Islamabad-Depot', 14, 20)
ON CONFLICT (org_id, sku) DO NOTHING;
