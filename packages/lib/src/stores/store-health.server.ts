import { and, db, eq, inArray, orders, products, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { getOrderLock } from "../billing/order-lock.server";
import { storeSetupFlagColumns, toStoreSetupFlags } from "../sellers/store-setup.server";
import { AWAITING_PREP_ORDER_STATUSES, AWAITING_PREP_STAGES } from "../store-api/orders/order-flow.lib";
import { ownOrders, stagesCondition } from "../store-api/orders/order-sql.server";
import { isSwitchOn } from "./platform-switches.server";
import { productInStore } from "./store-scope.server";
import { buildStoreHealth, STORE_HEALTH_ORDER_WAIT_HOURS, type StoreHealth } from "./store-health.lib";

/**
 * Reads the store health facts of one store (ROADMAP.md F-135b,
 * docs/plans/tallaby-mate.md §5.3) in one SQL statement plus the billing lock.
 * Live data, never cached (CLAUDE.md rule 8). Counts and yes/no only.
 *
 * Tenant isolation (rule 5): the store must be one of `sellerId`'s stores (not
 * deleted); otherwise the join finds no row and this returns null. Every child
 * count is scoped by the seller and the store.
 *
 * The counts mirror the dashboard home (apps/dashboard home.queries.ts), which
 * packages/lib can't import:
 * - products in the store: `productScopeSql` (productInStore, scope `managed`);
 * - unanswered questions: `getUnansweredQuestions` / the snapshot's `unanswered_questions`;
 * - low stock: the Inventory page's rule (store-api/inventory/inventory.server.ts
 *   `isLowSql`: stock <= the product's own level, 5 when unset, per variant), since
 *   the check's Fix button opens Inventory and both must show the same items;
 * - waiting orders: `countOrdersAwaitingPrep` (orders-list.query.ts) for the store,
 *   older than 24 h.
 */

/** Same as `DEFAULT_LOW_STOCK_LEVEL` in store-api/inventory/inventory.server.ts: change both together. */
export const STORE_HEALTH_DEFAULT_LOW_STOCK_LEVEL = 5;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const rowsOf = <T,>(result: unknown): T[] =>
  (Array.isArray(result) ? result : ((result as { rows?: T[] }).rows ?? [])) as T[];

export async function getStoreHealth({ sellerId, storeId }: { sellerId: string; storeId: string }): Promise<StoreHealth | null> {
  if (!UUID_RE.test(sellerId) || !UUID_RE.test(storeId)) return null;

  const catalogSplit = await isSwitchOn("stores_catalog_split");
  const inStore = productInStore(storeId, { catalogSplit, scope: "managed" });
  // `p` is in the store: the home's productScopeSql.
  const productScope: SQL = sql` AND EXISTS (SELECT 1 FROM ${products} WHERE ${products.id} = p.id AND ${inStore})`;
  const live = sql`p.seller_id = s.id AND p.status = 'active' AND p.deleted_at IS NULL${productScope}`;

  // countOrdersAwaitingPrep for this store, waiting more than 24 h.
  const ordersWaiting = and(
    ownOrders(sellerId),
    eq(orders.storeId, storeId),
    eq(orders.isTest, false),
    sql`coalesce(${orders.isDigitalOnly}, false) = false`,
    inArray(sql`COALESCE(${orders.status}::text, 'pending')`, [...AWAITING_PREP_ORDER_STATUSES]),
    stagesCondition(AWAITING_PREP_STAGES),
    sql`${orders.createdAt} < now() - make_interval(hours => ${STORE_HEALTH_ORDER_WAIT_HOURS}::int)`,
  )!;

  const [result, lock] = await Promise.all([
    db.execute(sql`
      SELECT
        st.site_status::text AS site_status,
        ${storeSetupFlagColumns(productScope)},
        (SELECT count(*)::int FROM products p WHERE ${live}) AS active_products,
        (SELECT count(*)::int FROM products p WHERE ${live}
          AND NOT (jsonb_typeof(p.images) = 'array' AND jsonb_array_length(p.images) > 0)) AS active_without_photo,
        (SELECT count(*)::int FROM products p WHERE ${live} AND p.purged_at IS NULL AND p.track_stock
          AND (
            (NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id)
              AND trunc(coalesce(p.quantity, 0)) <= coalesce(p.low_stock_threshold, ${STORE_HEALTH_DEFAULT_LOW_STOCK_LEVEL}))
            OR EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id
              AND v.stock IS NOT NULL AND v.stock <= coalesce(p.low_stock_threshold, ${STORE_HEALTH_DEFAULT_LOW_STOCK_LEVEL}))
          )) AS low_stock_products,
        (SELECT count(*)::int FROM product_questions q JOIN products p ON p.id = q.product_id
          WHERE p.seller_id = s.id AND q.is_answered = false${productScope}) AS unanswered_questions,
        (SELECT count(*)::int FROM ${orders} WHERE ${ordersWaiting}) AS orders_waiting,
        (nullif(btrim(st.contact ->> 'phone'), '') IS NOT NULL
          OR nullif(btrim(st.contact ->> 'whatsapp'), '') IS NOT NULL) AS has_contact,
        (nullif(btrim(s.return_policy), '') IS NOT NULL) AS has_return_policy,
        -- Same balance read as setup_wallet_funded (store-setup.server.ts); only the sign leaves the query.
        (coalesce((SELECT w.balance FROM seller_wallet w WHERE w.seller_id = s.id), s.wallet_balance, 0) < 0) AS wallet_negative
      FROM sellers s
      JOIN stores st ON st.id = ${storeId}::uuid AND st.seller_id = s.id AND st.deleted_at IS NULL
      WHERE s.id = ${sellerId}::uuid
    `),
    // The rule behind "every store offline because the trial ended without a top-up"
    // (docs/seller-top-up-rules.md §4); fails open (online) on a read error.
    getOrderLock(sellerId),
  ]);

  const row = rowsOf<Record<string, unknown>>(result)[0];
  if (!row) return null;

  return buildStoreHealth(
    {
      setup: toStoreSetupFlags(row),
      siteStatus: String(row.site_status ?? "draft"),
      billingOffline: lock.storeOffline,
      activeProducts: Number(row.active_products ?? 0),
      activeProductsWithoutPhoto: Number(row.active_without_photo ?? 0),
      hasContact: Boolean(row.has_contact),
      hasReturnPolicy: Boolean(row.has_return_policy),
      ordersWaiting: Number(row.orders_waiting ?? 0),
      lowStockProducts: Number(row.low_stock_products ?? 0),
      unansweredQuestions: Number(row.unanswered_questions ?? 0),
      walletNegative: Boolean(row.wallet_negative),
    },
    storeId,
  );
}
