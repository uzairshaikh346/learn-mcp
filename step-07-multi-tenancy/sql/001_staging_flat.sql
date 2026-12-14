CREATE SCHEMA IF NOT EXISTS staging;

-- Flat spreadsheet import (unnormalized: repeats customer, product, and category facts on every line).
CREATE TABLE IF NOT EXISTS staging.flat_sales (
  id SERIAL PRIMARY KEY,
  org_id TEXT NOT NULL,
  external_order_ref TEXT NOT NULL,
  order_date DATE NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_city TEXT NOT NULL,
  product_name TEXT NOT NULL,
  category_name TEXT NOT NULL,
  catalog_price_cents INTEGER NOT NULL,
  unit_price_cents INTEGER NOT NULL,
  quantity INTEGER NOT NULL
);
