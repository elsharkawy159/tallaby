import { db, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";

/**
 * What a store sold, per product (ROADMAP.md F-15a): the queries of the
 * dashboard's Reports page, shared with the API's overview (F-17b). Callers pass
 * a seller and a store they checked; every query filters by both. Test orders
 * and online orders nobody paid never count. Money is integer hundredths of the store's currency.
 */

/** Line items that never turned into revenue (same as the home page). */
const NON_REVENUE = sql`('cancelled', 'refunded', 'returned')`;

/**
 * An online order whose payment isn't finished (`o` is the orders table): not a sale until it is
 * paid (owner, 2026-12-25). The same rule as Admin's COUNTED_ORDER, for the seller's own figures.
 */
export const UNPAID_ONLINE = sql`(o.status = 'payment_processing' AND o.payment_status IS DISTINCT FROM 'paid')`;

export type SalesPeriod = {
  sellerId: string;
  storeId: string;
  /** A timestamptz expression, included. */
  start: SQL;
  /** Not included; open when left out. */
  end?: SQL;
  currency: string;
};

export type SoldProduct = {
  productId: string;
  title: string;
  /** As stored: a path in the "products" bucket or a full URL. */
  image: string | null;
  units: number;
  orders: number;
  revenuePiastres: number;
};

const toInt = (value: unknown) => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? Math.round(n) : 0;
};

/** A row with id, title, image, units, orders and piastres. */
export const toSoldProduct = (r: Record<string, unknown>): SoldProduct => ({
  productId: String(r.id),
  title: r.title == null ? "" : String(r.title),
  image: r.image == null ? null : String(r.image),
  units: toInt(r.units),
  orders: toInt(r.orders),
  revenuePiastres: toInt(r.piastres),
});

/** Units and revenue per product sold on this store's website in the period. */
export const soldCte = ({ sellerId, storeId, start, currency, end }: SalesPeriod) => sql`
  sold AS (
    SELECT oi.product_id,
           sum(oi.quantity)::int AS units,
           count(DISTINCT oi.order_id)::int AS orders,
           sum((oi.total * 100)::bigint) AS piastres
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
     WHERE oi.seller_id = ${sellerId}
       AND o.store_id = ${storeId}::uuid
       AND NOT o.is_test
       AND NOT ${UNPAID_ONLINE}
       AND coalesce(o.currency, 'EGP') = ${currency}
       AND oi.created_at >= ${start}
       AND oi.status NOT IN ${NON_REVENUE}
       AND coalesce(oi.is_refunded, false) = false${end ? sql` AND oi.created_at < ${end}` : sql``}
     GROUP BY oi.product_id
  )`;

export const productTitleSql = (locale: string) => sql`(SELECT t.title FROM product_translations t
  WHERE t.product_id = p.id
  ORDER BY (t.locale = ${locale}) DESC, (t.locale = 'ar') DESC
  LIMIT 1)`;

/** The products that sold for the most in the period; trashed products (0123) are left out. */
export async function loadBestSellers(period: SalesPeriod, locale: string, limit: number): Promise<SoldProduct[]> {
  const result = await db.execute(sql`
    WITH ${soldCte(period)}
    SELECT p.id, ${productTitleSql(locale)} AS title, p.images->>0 AS image,
           s.units, s.orders, s.piastres::text AS piastres
      FROM sold s
      JOIN products p ON p.id = s.product_id AND p.seller_id = ${period.sellerId} AND p.deleted_at IS NULL
     ORDER BY s.piastres DESC, s.units DESC
     LIMIT ${limit}
  `);
  return [...(result as Iterable<Record<string, unknown>>)].map(toSoldProduct);
}
