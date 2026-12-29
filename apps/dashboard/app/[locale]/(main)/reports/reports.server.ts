import { createCachedQuery, storeTags } from "@workspace/cache";
import { db, products } from "@workspace/db";
import { sql, type SQL } from "drizzle-orm";
import { UNPAID_ONLINE, productTitleSql, soldCte, toSoldProduct, type SoldProduct } from "@workspace/lib/analytics/store-sales/server";
import { productInStore } from "@workspace/lib/stores/scope/server";
import { addDays, isValidDay } from "@/lib/analytics/cairo-days.lib";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { productImageUrl } from "../_components/home.queries";
import type { ChannelRawRow } from "./report-channels.lib";
import { REPORT_PRODUCTS_PAGE, type ProductSort, type ProductView } from "./report-products.lib";
import { NO_SALES, type DailySales, type SalesDay, type SalesNumbers } from "./report-series.lib";
import { REPORT_TTL_SECONDS, toInt, type GovernorateRawRow, type PaymentMethodRawRow } from "./reports.lib";

/**
 * Report queries for one store (ROADMAP.md F-15a, F-197). Server-only, never called
 * from the client. Callers pass the session's sellerId and a storeId that
 * requireStore() already checked; every query joins `stores` on that seller
 * again (CLAUDE.md rule 5), so a foreign store id just returns nothing. Only this
 * store's orders count, for its owner and its staff alike.
 *
 * An online order counts once it is paid (UNPAID_ONLINE), as on the home page.
 *
 * The results hold counts and sums only (no order, customer or address rows)
 * and are cached for REPORT_TTL_SECONDS per seller + store + period under
 * storeTags.reports. Money is integer piastres, in the store's currency.
 */

/** Cairo days, both included. */
export type ReportPeriod = { start: string; end: string; days: number };

/** Line items that never turned into revenue (same as the home page). */
const NON_REVENUE = sql`('cancelled', 'refunded', 'returned')`;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `column` falls on a Cairo day from `start` to `end`, both included. */
const onDays = (column: SQL, start: string, end: string) => sql`${column} >= ((${start}::date)::timestamp AT TIME ZONE 'Africa/Cairo')
       AND ${column} < ((${end}::date + 1)::timestamp AT TIME ZONE 'Africa/Cairo')`;

/** This store's order lines (`oi`, `o`) that are a sale, in its currency. */
const saleLines = (sellerId: string, storeId: string, currency: string, start: string, end: string) => sql`
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN stores st ON st.id = o.store_id AND st.seller_id = ${sellerId}
     WHERE o.store_id = ${storeId}::uuid
       AND oi.seller_id = ${sellerId}
       AND ${onDays(sql`oi.created_at`, start, end)}
       AND oi.status NOT IN ${NON_REVENUE}
       AND coalesce(oi.is_refunded, false) = false
       AND coalesce(o.currency, 'EGP') = ${currency}
       AND NOT o.is_test
       AND NOT ${UNPAID_ONLINE}`;

const rowsOf = (result: unknown): Record<string, unknown>[] =>
  (Array.isArray(result) ? result : ((result as { rows?: unknown[] }).rows ?? [...(result as Iterable<unknown>)])) as Record<
    string,
    unknown
  >[];

export type StoreReportData = {
  /** Store orders placed in the period, grouped by the raw address governorate. */
  governorates: GovernorateRawRow[];
  /** This store's sales in the period by the raw `orders.payment_method` (folded by paymentMethodRows()). */
  paymentMethods: PaymentMethodRawRow[];
  /** Store checkouts that got an address but no order (store_checkout_leads, F-03). */
  abandonedCheckouts: number;
};

/** Same outcome rules as the customers page (`orderOutcome`, @workspace/lib/customers). */
const OUTCOME = sql`CASE
  WHEN o.status = 'delivered' THEN 'delivered'
  WHEN o.status = 'returned' OR EXISTS (
    SELECT 1 FROM shipments sh WHERE sh.order_id = o.id AND sh.status IN ('failed', 'returned')
  ) THEN 'refused'
  WHEN o.status IN ('cancelled', 'refunded', 'refund_requested') THEN 'cancelled'
  ELSE 'open' END`;

async function governorates(sellerId: string, storeId: string, start: string, end: string): Promise<GovernorateRawRow[]> {
  const result = await db.execute(sql`
    SELECT a.state AS governorate,
           count(*)::int AS orders,
           count(*) FILTER (WHERE x.outcome = 'delivered')::int AS delivered,
           count(*) FILTER (WHERE x.outcome = 'refused')::int AS refused,
           count(*) FILTER (WHERE x.outcome = 'cancelled')::int AS cancelled
      FROM (
        SELECT o.shipping_address_id, ${OUTCOME} AS outcome
          FROM orders o
          JOIN stores st ON st.id = o.store_id AND st.seller_id = ${sellerId}
         WHERE o.store_id = ${storeId}::uuid
           AND NOT o.is_test
           AND NOT ${UNPAID_ONLINE}
           AND ${onDays(sql`o.created_at`, start, end)}
      ) x
      LEFT JOIN user_addresses a ON a.id = x.shipping_address_id
     GROUP BY a.state
  `);
  return rowsOf(result).map((r) => ({
    governorate: r.governorate == null ? null : String(r.governorate),
    orders: toInt(r.orders),
    delivered: toInt(r.delivered),
    refused: toInt(r.refused),
    cancelled: toInt(r.cancelled),
  }));
}

async function paymentMethods(sellerId: string, storeId: string, start: string, end: string, currency: string): Promise<PaymentMethodRawRow[]> {
  const result = await db.execute(sql`
    SELECT o.payment_method AS method,
           count(DISTINCT oi.order_id)::int AS orders,
           coalesce(sum((oi.total * 100)::bigint), 0)::text AS revenue_piastres
    ${saleLines(sellerId, storeId, currency, start, end)}
     GROUP BY o.payment_method
  `);
  return rowsOf(result).map((r) => ({
    method: r.method == null ? null : String(r.method),
    orders: toInt(r.orders),
    revenuePiastres: toInt(r.revenue_piastres),
  }));
}

async function abandonedCheckouts(sellerId: string, storeId: string, start: string, end: string): Promise<number> {
  const result = await db.execute(sql`
    SELECT count(*)::int AS n
      FROM store_checkout_leads l
      JOIN stores st ON st.id = l.store_id AND st.seller_id = ${sellerId}
     WHERE l.store_id = ${storeId}::uuid
       AND l.seller_id = ${sellerId}
       AND l.order_id IS NULL
       AND ${onDays(sql`l.created_at`, start, end)}
  `);
  return toInt(rowsOf(result)[0]?.n);
}

/** False for ids or days that can't be right, before any query. */
const validScope = (sellerId: string, storeId: string, { start, end }: Pick<ReportPeriod, "start" | "end">) =>
  UUID_RE.test(sellerId) && UUID_RE.test(storeId) && isValidDay(start) && isValidDay(end);

const getCachedStoreReport = createCachedQuery({
  // v5: a period with an end; sources and products moved to queries of their own.
  name: "dashboard:store-report:v5",
  ttl: REPORT_TTL_SECONDS,
  tags: (sellerId: string, storeId: string, _start: string, _end: string, _currency: string) => [storeTags.reports(sellerId, storeId)],
  query: async (sellerId: string, storeId: string, start: string, end: string, currency: string): Promise<StoreReportData> => {
    const [govs, methods, abandoned] = await Promise.all([
      governorates(sellerId, storeId, start, end),
      paymentMethods(sellerId, storeId, start, end, currency),
      abandonedCheckouts(sellerId, storeId, start, end),
    ]);
    return { governorates: govs, paymentMethods: methods, abandonedCheckouts: abandoned };
  },
});

/** Overview's breakdown: how orders ended, how they were paid and the checkouts left behind. */
export async function getStoreReport(sellerId: string, storeId: string, period: ReportPeriod, currency: string): Promise<StoreReportData | null> {
  return validScope(sellerId, storeId, period) ? getCachedStoreReport(sellerId, storeId, period.start, period.end, currency) : null;
}

const toSales = (r: Record<string, unknown> | undefined): SalesNumbers =>
  r ? { revenuePiastres: toInt(r.revenue_piastres), orders: toInt(r.orders), webOrders: toInt(r.web_orders), units: toInt(r.units) } : NO_SALES;

const getCachedDailySales = createCachedQuery({
  name: "dashboard:report-daily-sales:v1",
  ttl: REPORT_TTL_SECONDS,
  tags: (sellerId: string, storeId: string, _previousStart: string, _start: string, _end: string, _currency: string) => [storeTags.reports(sellerId, storeId)],
  query: async (sellerId: string, storeId: string, previousStart: string, start: string, end: string, currency: string): Promise<DailySales> => {
    // One read for both periods; the rows with no day are each period's totals.
    const result = await db.execute(sql`
      WITH lines AS (
        SELECT (oi.created_at AT TIME ZONE 'Africa/Cairo')::date AS day,
               ((oi.created_at AT TIME ZONE 'Africa/Cairo')::date >= ${start}::date) AS is_current,
               oi.order_id, oi.quantity, (oi.total * 100)::bigint AS piastres,
               (o.order_source IN ('external', 'manual')) IS TRUE AS manual
        ${saleLines(sellerId, storeId, currency, previousStart, end)}
      )
      SELECT l.is_current, l.day::text AS day,
             count(DISTINCT l.order_id)::int AS orders,
             (count(DISTINCT l.order_id) FILTER (WHERE NOT l.manual))::int AS web_orders,
             coalesce(sum(l.quantity), 0)::int AS units,
             coalesce(sum(l.piastres), 0)::text AS revenue_piastres
        FROM lines l
       GROUP BY GROUPING SETS ((l.is_current, l.day), (l.is_current))
       ORDER BY l.day NULLS LAST
    `);
    const rows = rowsOf(result);
    const read = (current: boolean) => {
      const mine = rows.filter((r) => r.is_current === current);
      const days = mine.filter((r) => r.day != null).map((r): SalesDay => ({ day: String(r.day), ...toSales(r) }));
      return { days, totals: toSales(mine.find((r) => r.day == null)) };
    };
    const now = read(true);
    const before = read(false);
    return { days: now.days, previousDays: before.days, totals: now.totals, previousTotals: before.totals };
  },
});

/** Sales, orders and pieces per Cairo day, for the period and the one of the same length right before it. */
export async function getDailySales(sellerId: string, storeId: string, period: ReportPeriod, currency: string): Promise<DailySales | null> {
  if (!validScope(sellerId, storeId, period)) return null;
  return getCachedDailySales(sellerId, storeId, addDays(period.start, -period.days), period.start, period.end, currency);
}

const getCachedChannels = createCachedQuery({
  name: "dashboard:report-channels:v1",
  ttl: REPORT_TTL_SECONDS,
  tags: (sellerId: string, storeId: string, _start: string, _end: string, _currency: string) => [storeTags.reports(sellerId, storeId)],
  query: async (sellerId: string, storeId: string, start: string, end: string, currency: string): Promise<ChannelRawRow[]> => {
    const result = await db.execute(sql`
      SELECT (o.order_source IN ('external', 'manual')) IS TRUE AS manual,
             o.metadata->'manualOrder'->>'cameFrom' AS came_from,
             o.metadata->'utm'->>'source' AS source,
             o.metadata->'utm'->>'medium' AS medium,
             o.metadata->'utm'->>'referrerHost' AS referrer_host,
             o.metadata->'utm'->>'clickIds' AS click_ids,
             count(DISTINCT oi.order_id)::int AS orders,
             coalesce(sum((oi.total * 100)::bigint), 0)::text AS revenue_piastres
      ${saleLines(sellerId, storeId, currency, start, end)}
       GROUP BY 1, 2, 3, 4, 5, 6
    `);
    const text = (value: unknown) => (value == null ? null : String(value));
    return rowsOf(result).map((r) => ({
      manual: r.manual === true,
      cameFrom: text(r.came_from),
      source: text(r.source),
      medium: text(r.medium),
      referrerHost: text(r.referrer_host),
      // The JSON list as text ('["gclid"]'); the ids are plain words.
      clickIds: text(r.click_ids)?.match(/[a-z]+/g) ?? [],
      orders: toInt(r.orders),
      revenuePiastres: toInt(r.revenue_piastres),
    }));
  },
});

/** The period's sales by where the shopper first came from, still raw: channelRows() names them. */
export async function getSalesByChannel(sellerId: string, storeId: string, period: ReportPeriod, currency: string): Promise<ChannelRawRow[] | null> {
  return validScope(sellerId, storeId, period) ? getCachedChannels(sellerId, storeId, period.start, period.end, currency) : null;
}

export type ReportProduct = SoldProduct & {
  /** In the Trash: its sales still count, its page doesn't open. */
  deleted: boolean;
};
export type ProductsReport = {
  rows: ReportProduct[];
  /** Products in the list, over every page. */
  total: number;
};
export type ProductCounts = {
  sold: number;
  /** Products the store shows that sold nothing. */
  unsold: number;
};

const SORT_COLUMN: Record<ProductSort, SQL> = {
  sales: sql`coalesce(s.piastres, 0)`,
  units: sql`coalesce(s.units, 0)`,
  orders: sql`coalesce(s.orders, 0)`,
};

const soldIn = (sellerId: string, storeId: string, start: string, end: string, currency: string) =>
  soldCte({
    sellerId,
    storeId,
    start: sql`((${start}::date)::timestamp AT TIME ZONE 'Africa/Cairo')`,
    end: sql`((${end}::date + 1)::timestamp AT TIME ZONE 'Africa/Cairo')`,
    currency,
  });

/**
 * Active, not trashed products this store shows: the shared `productInStore` rule, scope `shown`
 * (F-87c), on the bare products table, as the queries alias it `p`.
 */
const shownInStore = (sellerId: string, storeId: string, catalogSplit: boolean) => sql`p.seller_id = ${sellerId}
         AND p.status = 'active'
         AND p.deleted_at IS NULL
         AND EXISTS (SELECT 1 FROM ${products} WHERE ${products.id} = p.id AND ${productInStore(storeId, { catalogSplit, scope: "shown" })})`;

const getCachedProducts = createCachedQuery({
  name: "dashboard:report-products:v1",
  ttl: REPORT_TTL_SECONDS,
  tags: (sellerId: string, storeId: string, _start: string, _end: string, _currency: string, _locale: string, _view: ProductView, _sort: ProductSort, _page: number, _catalogSplit: boolean) => [storeTags.reports(sellerId, storeId)],
  query: async (
    sellerId: string,
    storeId: string,
    start: string,
    end: string,
    currency: string,
    locale: string,
    view: ProductView,
    sort: ProductSort,
    page: number,
    /** Part of the key: flipping the switch never serves a list built on the other rule. */
    catalogSplit: boolean,
  ): Promise<ProductsReport> => {
    // Best: everything sold, trashed products too. Weakest: what the store shows now, no sales first.
    const rows =
      view === "best"
        ? sql`FROM sold s JOIN products p ON p.id = s.product_id AND p.seller_id = ${sellerId}
              JOIN stores st ON st.id = ${storeId}::uuid AND st.seller_id = ${sellerId}`
        : sql`FROM products p LEFT JOIN sold s ON s.product_id = p.id
              JOIN stores st ON st.id = ${storeId}::uuid AND st.seller_id = ${sellerId}
             WHERE ${shownInStore(sellerId, storeId, catalogSplit)}`;
    const direction = view === "best" ? sql`DESC` : sql`ASC`;
    const result = await db.execute(sql`
      WITH ${soldIn(sellerId, storeId, start, end, currency)}
      SELECT p.id, ${productTitleSql(locale)} AS title, p.images->>0 AS image, (p.deleted_at IS NOT NULL) AS deleted,
             coalesce(s.units, 0) AS units, coalesce(s.orders, 0) AS orders, coalesce(s.piastres, 0)::text AS piastres,
             count(*) OVER ()::int AS total
        ${rows}
       ORDER BY ${SORT_COLUMN[sort]} ${direction}, coalesce(s.piastres, 0) ${direction}, p.created_at ASC, p.id
       LIMIT ${REPORT_PRODUCTS_PAGE} OFFSET ${(page - 1) * REPORT_PRODUCTS_PAGE}
    `);
    const list = rowsOf(result);
    return {
      rows: list.map((r) => {
        const product = toSoldProduct(r);
        return { ...product, image: productImageUrl(product.image), deleted: r.deleted === true };
      }),
      total: toInt(list[0]?.total),
    };
  },
});

export async function getProductsReport(
  sellerId: string,
  storeId: string,
  period: ReportPeriod,
  currency: string,
  { locale, view, sort, page }: { locale: string; view: ProductView; sort: ProductSort; page: number },
): Promise<ProductsReport | null> {
  if (!validScope(sellerId, storeId, period)) return null;
  const catalogSplit = await isSwitchOn("stores_catalog_split");
  const load = (n: number) =>
    getCachedProducts(sellerId, storeId, period.start, period.end, currency, locale.startsWith("ar") ? "ar" : "en", view, sort, n, catalogSplit);
  const report = await load(page);
  // A page past the end (an old link, a shorter period) shows the first one.
  return report.rows.length === 0 && page > 1 ? load(1) : report;
}

const getCachedProductCounts = createCachedQuery({
  name: "dashboard:report-product-counts:v1",
  ttl: REPORT_TTL_SECONDS,
  tags: (sellerId: string, storeId: string, _start: string, _end: string, _currency: string, _catalogSplit: boolean) => [storeTags.reports(sellerId, storeId)],
  query: async (sellerId: string, storeId: string, start: string, end: string, currency: string, catalogSplit: boolean): Promise<ProductCounts> => {
    const result = await db.execute(sql`
      WITH ${soldIn(sellerId, storeId, start, end, currency)}
      SELECT (SELECT count(*)::int FROM sold) AS sold,
             (SELECT count(*)::int FROM products p
               JOIN stores st ON st.id = ${storeId}::uuid AND st.seller_id = ${sellerId}
              WHERE ${shownInStore(sellerId, storeId, catalogSplit)}
                AND NOT EXISTS (SELECT 1 FROM sold s WHERE s.product_id = p.id)) AS unsold
    `);
    const [row] = rowsOf(result);
    return { sold: toInt(row?.sold), unsold: toInt(row?.unsold) };
  },
});

export async function getProductCounts(sellerId: string, storeId: string, period: ReportPeriod, currency: string): Promise<ProductCounts | null> {
  if (!validScope(sellerId, storeId, period)) return null;
  return getCachedProductCounts(sellerId, storeId, period.start, period.end, currency, await isSwitchOn("stores_catalog_split"));
}
