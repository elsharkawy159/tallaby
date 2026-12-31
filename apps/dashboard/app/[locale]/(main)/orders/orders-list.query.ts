import { and, asc, db, desc, eq, inArray, isNull, orders, shipments, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { MANUAL_CAME_FROM } from "@workspace/lib/orders/manual";
import { orderSearchCondition, orderStageSql, ownOrders, stagesCondition } from "@workspace/lib/store-api/order-sql/server";
import { AWAITING_PREP_ORDER_STATUSES, AWAITING_PREP_STAGES } from "./order-flow.lib";
import {
  ORDERS_TABS,
  TAB_STAGES,
  type OrdersChannel,
  type OrdersListFilters,
  type OrdersSort,
  type OrdersTab,
} from "./orders-view.lib";

/**
 * The seller's orders list, on the server (ROADMAP.md F-43g). Every query is
 * scoped through order_items.seller_id to the session seller's id passed in by
 * the caller. Tabs, search and counts read the same rules the rows are built
 * with (order-flow.lib.ts, orders.lib.ts); orders-list.integration.test.ts
 * holds the two equal, so change them together.
 */

export { orderStageSql };

export type OrdersScope = Pick<OrdersListFilters, "channel" | "q" | "attention" | "from">;
type OrdersQuery = OrdersScope & Pick<OrdersListFilters, "tab" | "sort">;

/** A digital-only order (`orders.is_digital_only`) has nothing to ship: kept out of the to-prepare count and the carrier queues (F-108d). */
const notDigitalOnly = sql`coalesce(${orders.isDigitalOnly}, false) = false`;

/** The row's bosta?.needsAttention or shipblu?.needsAttention. */
const needsAttentionSql = (sellerId: string) => sql`COALESCE((
  SELECT sh.needs_attention AND sh.carrier IN ('bosta', 'shipblu') AND sh.seller_id = ${sellerId}
    FROM ${shipments} sh WHERE sh.order_id = ${orders.id}
), false)`;

/** manualCameFrom() in SQL, before its check against the list. */
const cameFromSql = sql`${orders.metadata}->'manualOrder'->>'cameFrom'`;

/** Store, search, the Bosta filter and where a manual order came from: what tab counts respect, as they always have. */
function scopeConditions(sellerId: string, filters: OrdersScope): (SQL | undefined)[] {
  return [
    ownOrders(sellerId),
    filters.channel === "all"
      ? undefined
      : filters.channel === "marketplace"
        ? isNull(orders.storeId)
        : eq(orders.storeId, filters.channel),
    orderSearchCondition(filters.q),
    filters.attention ? needsAttentionSql(sellerId) : undefined,
    filters.from ? sql`${cameFromSql} = ${filters.from}` : undefined,
  ];
}

const tabCondition = (tab: OrdersTab | null): SQL | undefined =>
  !tab || tab === "all" ? undefined : stagesCondition(TAB_STAGES[tab]);

function sortOrder(sort: OrdersSort): SQL[] {
  // created_at can repeat, so the id keeps paging stable.
  const newest = [sql`${orders.createdAt} DESC NULLS LAST`, desc(orders.id)];
  switch (sort) {
    case "oldest":
      return [sql`${orders.createdAt} ASC NULLS LAST`, asc(orders.id)];
    case "totalDesc":
      return [desc(orders.totalAmount), ...newest];
    case "totalAsc":
      return [asc(orders.totalAmount), ...newest];
    default:
      return newest;
  }
}

async function selectIds(
  sellerId: string,
  filters: OrdersQuery,
  paging?: { limit: number; offset?: number },
  extra?: SQL,
): Promise<string[]> {
  const query = db
    .select({ id: orders.id })
    .from(orders)
    .where(and(...scopeConditions(sellerId, filters), tabCondition(filters.tab), extra))
    .orderBy(...sortOrder(filters.sort))
    .$dynamic();
  const rows = await (paging ? query.limit(paging.limit).offset(paging.offset ?? 0) : query);
  return rows.map((r) => r.id);
}

/** Tab counts for a store, search and Bosta filter; countByTab() in SQL. */
export async function countOrdersByTab(sellerId: string, filters: OrdersScope): Promise<Record<OrdersTab, number>> {
  const rows = await db
    .select({ stage: orderStageSql, count: sql<number>`count(*)::int` })
    .from(orders)
    .where(and(...scopeConditions(sellerId, filters)))
    .groupBy(sql`1`);
  const counts = Object.fromEntries(ORDERS_TABS.map((tab) => [tab, 0])) as Record<OrdersTab, number>;
  for (const row of rows) {
    counts.all += row.count;
    for (const tab of ORDERS_TABS) {
      if (tab !== "all" && TAB_STAGES[tab].includes(row.stage)) counts[tab] += row.count;
    }
  }
  return counts;
}

/** isAwaitingPrep() in SQL: orders, not lines, in a store or marketplace channel or "all". */
export async function countOrdersAwaitingPrep(sellerId: string, channel: OrdersChannel): Promise<number> {
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(orders).where(awaitingPrepCondition(sellerId, channel));
  return row?.count ?? 0;
}

/** countOrdersAwaitingPrep's WHERE on `orders`: shared with the sidebar Orders badge, so the two always agree. */
export function awaitingPrepCondition(sellerId: string, channel: OrdersChannel): SQL | undefined {
  return and(
    ...scopeConditions(sellerId, { channel, q: "", attention: false, from: null }),
    // A test order is never prepared (F-76).
    eq(orders.isTest, false),
    // A digital-only order has nothing to prepare or ship (F-108d).
    notDigitalOnly,
    inArray(sql`COALESCE(${orders.status}::text, 'pending')`, [...AWAITING_PREP_ORDER_STATUSES]),
    stagesCondition(AWAITING_PREP_STAGES),
  );
}

/** Facts about the seller's orders in a channel (default every store), whatever the other filters: any orders at all, Bosta problems, and manual orders that say where they came from. */
export async function loadOrdersOverview(
  sellerId: string,
  channel: OrdersChannel = "all",
): Promise<{ orders: number; attention: number; cameFrom: number }> {
  const [row] = await db
    .select({
      orders: sql<number>`count(*)::int`,
      attention: sql<number>`(count(*) FILTER (WHERE ${needsAttentionSql(sellerId)}))::int`,
      cameFrom: sql<number>`(count(*) FILTER (WHERE ${inArray(cameFromSql, [...MANUAL_CAME_FROM])}))::int`,
    })
    .from(orders)
    .where(and(...scopeConditions(sellerId, { channel, q: "", attention: false, from: null })));
  return { orders: row?.orders ?? 0, attention: row?.attention ?? 0, cameFrom: row?.cameFrom ?? 0 };
}

/** One page of ids, in list order. */
export function listOrderIdsPage(sellerId: string, filters: OrdersQuery, page: number, size: number) {
  return selectIds(sellerId, filters, { limit: size, offset: (page - 1) * size });
}

/** Every filtered id (or the first `limit`), in list order: select all, export and print. */
export function listFilteredOrderIds(sellerId: string, filters: OrdersQuery, limit?: number) {
  return selectIds(sellerId, filters, limit ? { limit } : undefined);
}

/** Filtered orders of one store still waiting to ship, oldest work included: the Bosta and Wassalha queues. */
export function listShipQueueIds(sellerId: string, filters: OrdersQuery, limit: number) {
  return selectIds(sellerId, filters, { limit }, and(stagesCondition(["new", "to_ship"]), notDigitalOnly, eq(orders.deliveryMethod, "delivery")));
}
