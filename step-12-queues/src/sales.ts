import type { Client } from "@neondatabase/serverless";

export const BUSINESS_QUESTIONS = [
  "monthly_revenue",
  "top_products",
  "best_customers",
  "revenue_by_category",
  "orders_by_city",
  "average_order_value",
  "repeat_customers",
  "price_drift_check",
  "recent_orders",
  "category_product_counts",
] as const;

export type BusinessQuestion = (typeof BUSINESS_QUESTIONS)[number];

export const DESIGN_COMPARISONS = [
  "customer_city_mismatch",
  "product_price_drift",
  "revenue_totals",
] as const;

export type DesignComparison = (typeof DESIGN_COMPARISONS)[number];

/**
 * Copy the demo-org sample rows into a newly signed-in user's personal org
 * on first access so every tenant starts with realistic Stockroom sales data.
 */
export async function ensureOrgSeeded(client: Client, orgId: string): Promise<void> {
  if (orgId === "demo-org") return;
  const existing = await client.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM orders WHERE org_id = $1",
    [orgId],
  );
  if (Number(existing.rows[0]?.count ?? "0") > 0) return;

  await client.query("BEGIN");
  try {
    await client.query(
      `INSERT INTO staging.flat_sales (
        org_id, external_order_ref, order_date, customer_name, customer_email, customer_city,
        product_name, category_name, catalog_price_cents, unit_price_cents, quantity
      )
      SELECT $1, external_order_ref, order_date, customer_name, customer_email, customer_city,
        product_name, category_name, catalog_price_cents, unit_price_cents, quantity
      FROM staging.flat_sales WHERE org_id = 'demo-org'`,
      [orgId],
    );

    await client.query(
      `INSERT INTO categories (org_id, name)
       SELECT $1, name FROM categories WHERE org_id = 'demo-org'
       ON CONFLICT (org_id, name) DO NOTHING`,
      [orgId],
    );

    await client.query(
      `INSERT INTO customers (org_id, name, email, city)
       SELECT $1, name, email, city FROM customers WHERE org_id = 'demo-org'
       ON CONFLICT (org_id, email) DO NOTHING`,
      [orgId],
    );

    await client.query(
      `INSERT INTO products (org_id, category_id, name, catalog_price_cents)
       SELECT $1, c_new.id, p.name, p.catalog_price_cents
       FROM products p
       JOIN categories c_old ON c_old.id = p.category_id
       JOIN categories c_new ON c_new.org_id = $1 AND c_new.name = c_old.name
       WHERE p.org_id = 'demo-org'
       ON CONFLICT (org_id, name) DO NOTHING`,
      [orgId],
    );

    await client.query(
      `INSERT INTO orders (org_id, customer_id, external_ref, order_date, status)
       SELECT $1, cu_new.id, o.external_ref, o.order_date, o.status
       FROM orders o
       JOIN customers cu_old ON cu_old.id = o.customer_id
       JOIN customers cu_new ON cu_new.org_id = $1 AND cu_new.email = cu_old.email
       WHERE o.org_id = 'demo-org'
       ON CONFLICT (org_id, external_ref) DO NOTHING`,
      [orgId],
    );

    await client.query(
      `INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price_cents)
       SELECT $1, o_new.id, p_new.id, oi.quantity, oi.unit_price_cents
       FROM order_items oi
       JOIN orders o_old ON o_old.id = oi.order_id
       JOIN orders o_new ON o_new.org_id = $1 AND o_new.external_ref = o_old.external_ref
       JOIN products p_old ON p_old.id = oi.product_id
       JOIN products p_new ON p_new.org_id = $1 AND p_new.name = p_old.name
       WHERE oi.org_id = 'demo-org'`,
      [orgId],
    );

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }
}

export async function describeSchema(client: Client) {
  const columns = await client.query<{
    table_schema: string;
    table_name: string;
    column_name: string;
    data_type: string;
    is_nullable: string;
  }>(
    `SELECT table_schema, table_name, column_name, data_type, is_nullable
     FROM information_schema.columns
     WHERE table_schema IN ('public', 'staging')
       AND table_name IN ('flat_sales', 'customers', 'categories', 'products', 'orders', 'order_items')
     ORDER BY table_schema, table_name, ordinal_position`,
  );

  const keys = await client.query<{
    table_schema: string;
    table_name: string;
    constraint_type: string;
    column_name: string;
    foreign_table_name: string | null;
    foreign_column_name: string | null;
  }>(
    `SELECT
       tc.table_schema,
       tc.table_name,
       tc.constraint_type,
       kcu.column_name,
       ccu.table_name AS foreign_table_name,
       ccu.column_name AS foreign_column_name
     FROM information_schema.table_constraints tc
     JOIN information_schema.key_column_usage kcu
       ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
     LEFT JOIN information_schema.constraint_column_usage ccu
       ON tc.constraint_name = ccu.constraint_name AND tc.constraint_type = 'FOREIGN KEY'
     WHERE tc.table_schema IN ('public', 'staging')
       AND tc.table_name IN ('flat_sales', 'customers', 'categories', 'products', 'orders', 'order_items')
       AND tc.constraint_type IN ('PRIMARY KEY', 'FOREIGN KEY')
     ORDER BY tc.table_schema, tc.table_name, tc.constraint_type`,
  );

  return { columns: columns.rows, keys: keys.rows };
}

const QUESTION_SQL: Record<BusinessQuestion, string> = {
  monthly_revenue: `
    SELECT TO_CHAR(o.order_date, 'YYYY-MM') AS month,
           SUM(oi.quantity * oi.unit_price_cents)::int AS revenue_cents
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id AND oi.org_id = o.org_id
    WHERE o.org_id = $1
    GROUP BY 1 ORDER BY 1`,
  top_products: `
    SELECT p.name AS product,
           SUM(oi.quantity)::int AS units_sold,
           SUM(oi.quantity * oi.unit_price_cents)::int AS revenue_cents
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id AND p.org_id = oi.org_id
    WHERE oi.org_id = $1
    GROUP BY p.id, p.name ORDER BY revenue_cents DESC`,
  best_customers: `
    SELECT cu.name AS customer, cu.city,
           COUNT(DISTINCT o.id)::int AS order_count,
           SUM(oi.quantity * oi.unit_price_cents)::int AS total_spent_cents
    FROM customers cu
    JOIN orders o ON o.customer_id = cu.id AND o.org_id = cu.org_id
    JOIN order_items oi ON oi.order_id = o.id AND oi.org_id = o.org_id
    WHERE cu.org_id = $1
    GROUP BY cu.id, cu.name, cu.city ORDER BY total_spent_cents DESC`,
  revenue_by_category: `
    SELECT c.name AS category,
           SUM(oi.quantity * oi.unit_price_cents)::int AS revenue_cents
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id AND p.org_id = oi.org_id
    JOIN categories c ON c.id = p.category_id AND c.org_id = p.org_id
    WHERE oi.org_id = $1
    GROUP BY c.id, c.name ORDER BY revenue_cents DESC`,
  orders_by_city: `
    SELECT cu.city,
           COUNT(DISTINCT o.id)::int AS order_count,
           SUM(oi.quantity * oi.unit_price_cents)::int AS revenue_cents
    FROM customers cu
    JOIN orders o ON o.customer_id = cu.id AND o.org_id = cu.org_id
    JOIN order_items oi ON oi.order_id = o.id AND oi.org_id = o.org_id
    WHERE cu.org_id = $1
    GROUP BY cu.city ORDER BY revenue_cents DESC`,
  average_order_value: `
    SELECT ROUND(AVG(order_total))::int AS avg_order_cents,
           COUNT(*)::int AS total_orders
    FROM (
      SELECT o.id, SUM(oi.quantity * oi.unit_price_cents) AS order_total
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id AND oi.org_id = o.org_id
      WHERE o.org_id = $1
      GROUP BY o.id
    ) t`,
  repeat_customers: `
    SELECT cu.name AS customer, COUNT(o.id)::int AS order_count
    FROM customers cu
    JOIN orders o ON o.customer_id = cu.id AND o.org_id = cu.org_id
    WHERE cu.org_id = $1
    GROUP BY cu.id, cu.name HAVING COUNT(o.id) > 1
    ORDER BY order_count DESC`,
  price_drift_check: `
    SELECT o.external_ref, p.name AS product,
           oi.unit_price_cents AS sold_price_cents,
           p.catalog_price_cents AS current_catalog_price_cents
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id AND o.org_id = oi.org_id
    JOIN products p ON p.id = oi.product_id AND p.org_id = oi.org_id
    WHERE oi.org_id = $1 AND oi.unit_price_cents <> p.catalog_price_cents
    ORDER BY o.order_date`,
  recent_orders: `
    SELECT o.external_ref, o.order_date::text, cu.name AS customer,
           SUM(oi.quantity * oi.unit_price_cents)::int AS total_cents
    FROM orders o
    JOIN customers cu ON cu.id = o.customer_id AND cu.org_id = o.org_id
    JOIN order_items oi ON oi.order_id = o.id AND oi.org_id = o.org_id
    WHERE o.org_id = $1
    GROUP BY o.id, o.external_ref, o.order_date, cu.name
    ORDER BY o.order_date DESC`,
  category_product_counts: `
    SELECT c.name AS category, COUNT(p.id)::int AS product_count
    FROM categories c
    LEFT JOIN products p ON p.category_id = c.id AND p.org_id = c.org_id
    WHERE c.org_id = $1
    GROUP BY c.id, c.name ORDER BY c.name`,
};

export async function answerBusinessQuestion(
  client: Client,
  orgId: string,
  question: BusinessQuestion,
) {
  await ensureOrgSeeded(client, orgId);
  const res = await client.query(QUESTION_SQL[question], [orgId]);
  return res.rows;
}

export async function compareDesigns(
  client: Client,
  orgId: string,
  comparison: DesignComparison,
) {
  await ensureOrgSeeded(client, orgId);

  if (comparison === "customer_city_mismatch") {
    const flat = await client.query(
      `SELECT customer_email, ARRAY_AGG(DISTINCT customer_city ORDER BY customer_city) AS cities
       FROM staging.flat_sales WHERE org_id = $1
       GROUP BY customer_email HAVING COUNT(DISTINCT customer_city) > 1`,
      [orgId],
    );
    const normalized = await client.query(
      `SELECT email, city FROM customers WHERE org_id = $1 ORDER BY email`,
      [orgId],
    );
    return {
      anomaly: "In flat_sales, the same customer has conflicting city spellings ('Karachi' vs 'KHI'). 3NF stores one canonical city per customer.",
      flatAnomalies: flat.rows,
      normalizedRows: normalized.rows,
    };
  }

  if (comparison === "product_price_drift") {
    const flat = await client.query(
      `SELECT product_name, ARRAY_AGG(DISTINCT catalog_price_cents ORDER BY catalog_price_cents) AS catalog_prices
       FROM staging.flat_sales WHERE org_id = $1
       GROUP BY product_name HAVING COUNT(DISTINCT catalog_price_cents) > 1`,
      [orgId],
    );
    const normalized = await client.query(
      `SELECT name, catalog_price_cents FROM products WHERE org_id = $1 ORDER BY name`,
      [orgId],
    );
    return {
      anomaly: "In flat_sales, catalog_price_cents is repeated on every row and disagrees across dates. 3NF keeps one current catalog_price_cents on products and preserves historical unit_price_cents on order_items.",
      flatAnomalies: flat.rows,
      normalizedRows: normalized.rows,
    };
  }

  const flatTotals = await client.query(
    `SELECT COUNT(*)::int AS row_count, SUM(quantity * unit_price_cents)::int AS total_cents
     FROM staging.flat_sales WHERE org_id = $1`,
    [orgId],
  );
  const normTotals = await client.query(
    `SELECT COUNT(*)::int AS item_count, SUM(quantity * unit_price_cents)::int AS total_cents
     FROM order_items WHERE org_id = $1`,
    [orgId],
  );
  return {
    anomaly: "Both designs agree on historical revenue because order_items intentionally keeps unit_price_cents at the time of sale.",
    flat: flatTotals.rows[0],
    normalized: normTotals.rows[0],
  };
}

export interface ListOrdersParams {
  limit: number;
  cursor?: number;
  status?: string;
  customerEmail?: string;
}

export async function listOrders(client: Client, orgId: string, params: ListOrdersParams) {
  await ensureOrgSeeded(client, orgId);
  const conditions: string[] = ["o.org_id = $1"];
  const values: unknown[] = [orgId];
  let idx = 2;

  if (params.cursor !== undefined) {
    conditions.push(`o.id < $${idx++}`);
    values.push(params.cursor);
  }
  if (params.status) {
    conditions.push(`o.status = $${idx++}`);
    values.push(params.status);
  }
  if (params.customerEmail) {
    conditions.push(`cu.email = $${idx++}`);
    values.push(params.customerEmail);
  }

  values.push(params.limit + 1);
  const res = await client.query<{
    id: number;
    external_ref: string;
    order_date: string;
    status: string;
    customer_name: string;
    customer_email: string;
    total_cents: number;
  }>(
    `SELECT o.id, o.external_ref, o.order_date::text, o.status,
            cu.name AS customer_name, cu.email AS customer_email,
            COALESCE(SUM(oi.quantity * oi.unit_price_cents), 0)::int AS total_cents
     FROM orders o
     JOIN customers cu ON cu.id = o.customer_id AND cu.org_id = o.org_id
     LEFT JOIN order_items oi ON oi.order_id = o.id AND oi.org_id = o.org_id
     WHERE ${conditions.join(" AND ")}
     GROUP BY o.id, o.external_ref, o.order_date, o.status, cu.name, cu.email
     ORDER BY o.id DESC
     LIMIT $${idx}`,
    values,
  );

  const hasMore = res.rows.length > params.limit;
  const orders = hasMore ? res.rows.slice(0, params.limit) : res.rows;
  const nextCursor = hasMore ? orders[orders.length - 1]!.id : null;
  return { orders, nextCursor };
}

export async function getSalesSummary(
  client: Client,
  orgId: string,
  groupBy: "month" | "product" | "customer",
) {
  await ensureOrgSeeded(client, orgId);
  const totals = await client.query<{ total_orders: number; total_revenue_cents: number }>(
    `SELECT COUNT(DISTINCT o.id)::int AS total_orders,
            COALESCE(SUM(oi.quantity * oi.unit_price_cents), 0)::int AS total_revenue_cents
     FROM orders o
     LEFT JOIN order_items oi ON oi.order_id = o.id AND oi.org_id = o.org_id
     WHERE o.org_id = $1`,
    [orgId],
  );

  const groupSql =
    groupBy === "month"
      ? `SELECT TO_CHAR(o.order_date, 'YYYY-MM') AS label,
                COUNT(DISTINCT o.id)::int AS orders,
                SUM(oi.quantity * oi.unit_price_cents)::int AS revenue_cents
         FROM orders o
         JOIN order_items oi ON oi.order_id = o.id AND oi.org_id = o.org_id
         WHERE o.org_id = $1
         GROUP BY 1 ORDER BY 1 DESC`
      : groupBy === "product"
        ? `SELECT p.name AS label,
                  SUM(oi.quantity)::int AS units,
                  SUM(oi.quantity * oi.unit_price_cents)::int AS revenue_cents
           FROM order_items oi
           JOIN products p ON p.id = oi.product_id AND p.org_id = oi.org_id
           WHERE oi.org_id = $1
           GROUP BY p.id, p.name ORDER BY revenue_cents DESC`
        : `SELECT cu.name AS label,
                  COUNT(DISTINCT o.id)::int AS orders,
                  SUM(oi.quantity * oi.unit_price_cents)::int AS revenue_cents
           FROM customers cu
           JOIN orders o ON o.customer_id = cu.id AND o.org_id = cu.org_id
           JOIN order_items oi ON oi.order_id = o.id AND oi.org_id = o.org_id
           WHERE cu.org_id = $1
           GROUP BY cu.id, cu.name ORDER BY revenue_cents DESC`;

  const breakdown = await client.query(groupSql, [orgId]);
  return {
    groupBy,
    totals: totals.rows[0],
    breakdown: breakdown.rows,
  };
}

export interface CreateOrderItemInput {
  productName: string;
  quantity: number;
}

export async function createOrder(
  client: Client,
  orgId: string,
  customerEmail: string,
  items: CreateOrderItemInput[],
) {
  await ensureOrgSeeded(client, orgId);
  const customer = await client.query<{ id: number; name: string }>(
    `SELECT id, name FROM customers WHERE org_id = $1 AND email = $2`,
    [orgId, customerEmail],
  );
  if (customer.rows.length === 0) {
    throw new Error(`Customer "${customerEmail}" not found.`);
  }

  const externalRef = `ORD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const orderRes = await client.query<{ id: number; external_ref: string; order_date: string }>(
    `INSERT INTO orders (org_id, customer_id, external_ref, order_date, status)
     VALUES ($1, $2, $3, CURRENT_DATE, 'completed')
     RETURNING id, external_ref, order_date::text`,
    [orgId, customer.rows[0]!.id, externalRef],
  );
  const order = orderRes.rows[0]!;

  let totalCents = 0;
  for (const item of items) {
    const prod = await client.query<{ id: number; catalog_price_cents: number }>(
      `SELECT id, catalog_price_cents FROM products WHERE org_id = $1 AND name = $2`,
      [orgId, item.productName],
    );
    if (prod.rows.length === 0) {
      throw new Error(`Product "${item.productName}" not found.`);
    }
    const unitPrice = prod.rows[0]!.catalog_price_cents;
    await client.query(
      `INSERT INTO order_items (org_id, order_id, product_id, quantity, unit_price_cents)
       VALUES ($1, $2, $3, $4, $5)`,
      [orgId, order.id, prod.rows[0]!.id, item.quantity, unitPrice],
    );
    totalCents += unitPrice * item.quantity;
  }

  return {
    id: order.id,
    externalRef: order.external_ref,
    orderDate: order.order_date,
    customerName: customer.rows[0]!.name,
    totalCents,
  };
}
