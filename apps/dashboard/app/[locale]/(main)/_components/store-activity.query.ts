import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { UNPAID_ONLINE } from "@workspace/lib/analytics/store-sales/server";

/**
 * Home › store activity: checkouts started, checkouts not completed and cross-sell offers taken on
 * the seller's store websites. Server-only. `stores` is joined on the seller again (CLAUDE.md
 * rule 5), so a foreign store id counts nothing. Counts only: no customer or order leaves this query.
 */

export type StoreActivity = {
  /** Orders placed on the website (any status) plus the checkouts not completed, like Reports. */
  checkouts: number;
  /** Checkouts that got an address but no order (store_checkout_leads, kept LEAD_RETENTION_DAYS). */
  missed: number;
  /** Times a cross-sell offer was added: lines still in a cart plus lines ordered. */
  crossSells: number;
  /** Carts and orders with at least one of them. */
  crossSellCarts: number;
  /** Days with any activity. `orders` follows the same rules as the Conversion rate card. */
  days: { day: string; checkouts: number; orders: number }[];
};

export const EMPTY_STORE_ACTIVITY: StoreActivity = { checkouts: 0, missed: 0, crossSells: 0, crossSellCarts: 0, days: [] };

type Row = { checkouts: number; missed: number; cross_sells: number; cross_sell_carts: number; days: StoreActivity["days"] | null };

/** `start` and `end` are Cairo days, both included. */
export async function loadStoreActivity(
  sellerId: string,
  storeIds: string[],
  { start, end }: { start: string; end: string },
): Promise<StoreActivity> {
  if (storeIds.length === 0) return EMPTY_STORE_ACTIVITY;
  const ids = sql.join(storeIds.map((id) => sql`${id}::uuid`), sql`, `);

  const result = await db.execute(sql`
    WITH bounds AS (
      SELECT (${start}::date)::timestamp AT TIME ZONE 'Africa/Cairo' AS from_at,
             (${end}::date + 1)::timestamp AT TIME ZONE 'Africa/Cairo' AS to_at
    ),
    mine AS (SELECT st.id FROM stores st WHERE st.seller_id = ${sellerId} AND st.id IN (${ids})),
    missed AS (
      SELECT (l.created_at AT TIME ZONE 'Africa/Cairo')::date AS day
        FROM store_checkout_leads l
        JOIN mine ON mine.id = l.store_id
       CROSS JOIN bounds b
       WHERE l.seller_id = ${sellerId} AND l.order_id IS NULL
         AND l.created_at >= b.from_at AND l.created_at < b.to_at
    ),
    placed AS (
      SELECT (o.created_at AT TIME ZONE 'Africa/Cairo')::date AS day
        FROM orders o
        JOIN mine ON mine.id = o.store_id
       CROSS JOIN bounds b
       WHERE NOT o.is_test AND o.order_source NOT IN ('external', 'manual')
         AND o.created_at >= b.from_at AND o.created_at < b.to_at
    ),
    kept AS (
      SELECT DISTINCT (oi.created_at AT TIME ZONE 'Africa/Cairo')::date AS day, oi.order_id
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        JOIN mine ON mine.id = o.store_id
       CROSS JOIN bounds b
       WHERE oi.seller_id = ${sellerId} AND NOT o.is_test AND NOT ${UNPAID_ONLINE}
         AND oi.status NOT IN ('cancelled', 'refunded', 'returned')
         AND coalesce(oi.is_refunded, false) = false
         AND oi.created_at >= b.from_at AND oi.created_at < b.to_at
    ),
    -- Placing an order deletes its cart lines, so a line is only ever in one of the two halves.
    cross_sells AS (
      SELECT ci.cart_id AS holder
        FROM cart_items ci
        JOIN carts c ON c.id = ci.cart_id
        JOIN mine ON mine.id = c.store_id
       CROSS JOIN bounds b
       WHERE ci.seller_id = ${sellerId} AND ci.cross_sell_id IS NOT NULL AND ci.saved_for_later IS NOT TRUE
         AND ci.created_at >= b.from_at AND ci.created_at < b.to_at
      UNION ALL
      SELECT oi.order_id
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        JOIN mine ON mine.id = o.store_id
       CROSS JOIN bounds b
       WHERE oi.seller_id = ${sellerId} AND NOT o.is_test AND oi.metadata->'crossSell' IS NOT NULL
         AND oi.created_at >= b.from_at AND oi.created_at < b.to_at
    ),
    daily AS (
      SELECT day, sum(checkouts)::int AS checkouts, sum(orders)::int AS orders
        FROM (
          SELECT day, 1 AS checkouts, 0 AS orders FROM missed
          UNION ALL SELECT day, 1, 0 FROM placed
          UNION ALL SELECT day, 0, 1 FROM kept
        ) x
       GROUP BY day
    )
    SELECT (SELECT count(*)::int FROM missed) + (SELECT count(*)::int FROM placed) AS checkouts,
           (SELECT count(*)::int FROM missed) AS missed,
           (SELECT count(*)::int FROM cross_sells) AS cross_sells,
           (SELECT count(DISTINCT holder)::int FROM cross_sells) AS cross_sell_carts,
           (SELECT json_agg(json_build_object('day', d.day::text, 'checkouts', d.checkouts, 'orders', d.orders) ORDER BY d.day)
              FROM daily d) AS days
  `);

  const [row] = [...(result as unknown as Iterable<Row>)];
  if (!row) return EMPTY_STORE_ACTIVITY;
  return {
    checkouts: Number(row.checkouts),
    missed: Number(row.missed),
    crossSells: Number(row.cross_sells),
    crossSellCarts: Number(row.cross_sell_carts),
    days: row.days ?? [],
  };
}
