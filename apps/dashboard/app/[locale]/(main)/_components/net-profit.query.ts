import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { UNPAID_ONLINE } from "@workspace/lib/analytics/store-sales/server";
import type { HomeChannel } from "./home.shared";

/**
 * Home › net profit (0224, ROADMAP.md F-183b): what the seller's lines sold for, after their
 * discounts, minus what the products cost. The seller's own expenses come off after it
 * (getNetProfit, 0235); shipping and Tallaby fees aren't taken off.
 * Server-only; the lines are the Sales card's (getSalesOverview), in one currency.
 */

export type NetProfit = {
  profit: number;
  /** Order lines whose product has a cost: the ones `profit` is made of. */
  counted: number;
  /** Products sold with no cost: left out, never counted as free. */
  missingProducts: number;
  /** What the products behind `profit` cost. */
  costs: number;
  /** What the products with no cost sold for: not in `profit`. */
  uncostedSales: number;
};

export const EMPTY_NET_PROFIT: NetProfit = { profit: 0, counted: 0, missingProducts: 0, costs: 0, uncostedSales: 0 };

type Row = { profit: number; counted: number; missing_products: number; costs: number; uncosted_sales: number };

/** `start` and `end` are Cairo days, both included. `channel` was checked against the seller's stores (resolveHomeChannel). */
export async function loadNetProfit(
  sellerId: string,
  channel: HomeChannel,
  { start, end }: { start: string; end: string },
  currency: string,
): Promise<NetProfit> {
  const inChannel =
    channel === "all" ? sql`` : channel === "marketplace" ? sql`AND o.store_id IS NULL` : sql`AND o.store_id = ${channel}::uuid`;

  const result = await db.execute(sql`
    WITH lines AS (
      SELECT oi.product_id, oi.quantity, oi.total, (oi.created_at AT TIME ZONE 'Africa/Cairo')::date AS day
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
       WHERE oi.seller_id = ${sellerId}
         AND NOT o.is_test
         AND NOT ${UNPAID_ONLINE}
         AND coalesce(o.currency, 'EGP') = ${currency}
         AND oi.status NOT IN ('cancelled', 'refunded', 'returned')
         AND coalesce(oi.is_refunded, false) = false
         AND oi.created_at >= ((${start}::date)::timestamp AT TIME ZONE 'Africa/Cairo')
         AND oi.created_at < ((${end}::date + 1)::timestamp AT TIME ZONE 'Africa/Cairo')
         ${inChannel}
    )
    SELECT coalesce(sum(l.total - l.quantity * c.cost), 0)::float8 AS profit,
           count(c.cost)::int AS counted,
           (count(DISTINCT l.product_id) FILTER (WHERE c.cost IS NULL))::int AS missing_products,
           coalesce(sum(l.quantity * c.cost), 0)::float8 AS costs,
           coalesce(sum(l.total) FILTER (WHERE c.cost IS NULL), 0)::float8 AS uncosted_sales
      FROM lines l
      -- The cost of the order's day; an order older than the first cost takes the first one. An emptied
      -- cost counts only while it is the newest: once a cost is entered again, no order is left without one.
      LEFT JOIN LATERAL (
        SELECT pc.cost
          FROM product_costs pc
         WHERE pc.product_id = l.product_id AND pc.currency = ${currency}
           AND (pc.cost IS NOT NULL OR NOT EXISTS (
             SELECT 1 FROM product_costs later
              WHERE later.product_id = pc.product_id AND later.currency = pc.currency AND later.effective_from > pc.effective_from))
         ORDER BY (pc.effective_from <= l.day) DESC, abs(pc.effective_from - l.day)
         LIMIT 1
      ) c ON true
  `);

  const [row] = [...(result as unknown as Iterable<Row>)];
  if (!row) return EMPTY_NET_PROFIT;
  return {
    profit: Number(row.profit),
    counted: Number(row.counted),
    missingProducts: Number(row.missing_products),
    costs: Number(row.costs),
    uncostedSales: Number(row.uncosted_sales),
  };
}
