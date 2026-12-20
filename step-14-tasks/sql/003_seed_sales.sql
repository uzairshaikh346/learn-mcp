-- Seed sample Stockroom sales into staging.flat_sales (including intentional flat-file anomalies)
-- and into the normalized 3NF tables for 'demo-org'.

INSERT INTO staging.flat_sales (
  org_id, external_order_ref, order_date, customer_name, customer_email, customer_city,
  product_name, category_name, catalog_price_cents, unit_price_cents, quantity
) VALUES
  ('demo-org', 'ORD-1001', '2026-01-12', 'Ayesha Traders', 'orders@ayeshatraders.pk', 'Karachi', 'Barcode Scanner Pro', 'Hardware', 12000, 12000, 2),
  ('demo-org', 'ORD-1001', '2026-01-12', 'Ayesha Traders', 'orders@ayeshatraders.pk', 'Karachi', 'Thermal Receipt Roll (50pk)', 'Supplies', 2500, 2500, 5),
  ('demo-org', 'ORD-1002', '2026-02-04', 'Lahore Mart', 'buy@lahoremart.pk', 'Lahore', 'POS Touch Terminal', 'Hardware', 45000, 45000, 1),
  ('demo-org', 'ORD-1003', '2026-02-19', 'Ayesha Traders', 'orders@ayeshatraders.pk', 'KHI', 'Barcode Scanner Pro', 'Hardware', 13500, 13500, 3),
  ('demo-org', 'ORD-1004', '2026-03-08', 'Islamabad Grocers', 'procurement@isbgrocers.pk', 'Islamabad', 'Shipping Labels (1000pk)', 'Supplies', 1800, 1800, 10),
  ('demo-org', 'ORD-1005', '2026-03-22', 'Lahore Mart', 'buy@lahoremart.pk', 'Lahore', 'Barcode Scanner Pro', 'Hardware', 13500, 13000, 4);

INSERT INTO categories (org_id, name) VALUES
  ('demo-org', 'Hardware'),
  ('demo-org', 'Supplies')
ON CONFLICT (org_id, name) DO NOTHING;

INSERT INTO customers (org_id, name, email, city) VALUES
  ('demo-org', 'Ayesha Traders', 'orders@ayeshatraders.pk', 'Karachi'),
  ('demo-org', 'Lahore Mart', 'buy@lahoremart.pk', 'Lahore'),
  ('demo-org', 'Islamabad Grocers', 'procurement@isbgrocers.pk', 'Islamabad')
ON CONFLICT (org_id, email) DO NOTHING;

INSERT INTO products (org_id, category_id, name, catalog_price_cents)
SELECT 'demo-org', c.id, v.name, v.price
FROM (VALUES
  ('Hardware', 'Barcode Scanner Pro', 13500),
  ('Hardware', 'POS Touch Terminal', 45000),
  ('Supplies', 'Thermal Receipt Roll (50pk)', 2500),
  ('Supplies', 'Shipping Labels (1000pk)', 1800)
) AS v(cat, name, price)
JOIN categories c ON c.org_id = 'demo-org' AND c.name = v.cat
ON CONFLICT (org_id, name) DO NOTHING;

INSERT INTO orders (org_id, customer_id, external_ref, order_date, status)
SELECT 'demo-org', cu.id, v.ref, v.dt::date, 'completed'
FROM (VALUES
  ('ORD-1001', 'orders@ayeshatraders.pk', '2026-01-12'),
  ('ORD-1002', 'buy@lahoremart.pk', '2026-02-04'),
  ('ORD-1003', 'orders@ayeshatraders.pk', '2026-02-19'),
  ('ORD-1004', 'procurement@isbgrocers.pk', '2026-03-08'),
  ('ORD-1005', 'buy@lahoremart.pk', '2026-03-22')
) AS v(ref, email, dt)
JOIN customers cu ON cu.org_id = 'demo-org' AND cu.email = v.email
ON CONFLICT (org_id, external_ref) DO NOTHING;

INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price_cents)
SELECT 'demo-org', o.id, p.id, v.qty, v.unit_price
FROM (VALUES
  ('ORD-1001', 'Barcode Scanner Pro', 2, 12000),
  ('ORD-1001', 'Thermal Receipt Roll (50pk)', 5, 2500),
  ('ORD-1002', 'POS Touch Terminal', 1, 45000),
  ('ORD-1003', 'Barcode Scanner Pro', 3, 13500),
  ('ORD-1004', 'Shipping Labels (1000pk)', 10, 1800),
  ('ORD-1005', 'Barcode Scanner Pro', 4, 13000)
) AS v(ref, prod, qty, unit_price)
JOIN orders o ON o.org_id = 'demo-org' AND o.external_ref = v.ref
JOIN products p ON p.org_id = 'demo-org' AND p.name = v.prod;
