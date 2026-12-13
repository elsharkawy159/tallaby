import { db, orders, shipments, storeFormSubmissions, stores } from "@workspace/db";
import { and, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { awaitingPrepCondition } from "@/app/[locale]/(main)/orders/orders-list.query";
import type { SidebarCounts } from "./sidebar.types";

export type SidebarCountsScope = {
  /** A seller who isn't activated gets no count that follows from orders (ROADMAP.md F-68): those stay 0, unread. */
  ordersLocked: boolean;
  /** The store selected in the sidebar (one of this seller's, from getSellerStores); null = the account. */
  storeId: string | null;
};

const ZERO = sql`0`;
const countOf = (table: PgTable, where: SQL | undefined) => sql`(SELECT count(*) FROM ${table} WHERE ${where ?? sql`true`})`;

/**
 * The sidebar badges in one statement (one round trip, one pool connection).
 * Only to-do counts are badged (F-145b): orders to prepare, active deliveries
 * and new form entries. Every count is scoped to `sellerId` (the session
 * seller) and, where the page it links to is per store, to `storeId`.
 */
export function sidebarCountsSql(sellerId: string, { ordersLocked, storeId }: SidebarCountsScope): SQL {
  // Delivery tracking lists the selected store's orders only (owner, 2026-11-29).
  const storeOrderIds = storeId ? db.select({ id: orders.id }).from(orders).where(eq(orders.storeId, storeId)) : null;
  return sql`SELECT
    ${
      ordersLocked
        ? ZERO
        : // Orders waiting for the seller (to prepare), counted exactly like the home "Needs your attention"
          // card (countOrdersAwaitingPrep): orders, not lines, of the selected store; no store = every channel.
          countOf(orders, awaitingPrepCondition(sellerId, storeId ?? "all"))
    } AS orders,
    ${
      ordersLocked
        ? ZERO
        : countOf(
            shipments,
            and(
              eq(shipments.sellerId, sellerId),
              inArray(shipments.status, ["assigned", "out_for_delivery"]),
              storeOrderIds ? inArray(shipments.orderId, storeOrderIds) : undefined,
            ),
          )
    } AS shipments,
    (SELECT count(*) FROM ${storeFormSubmissions}
       INNER JOIN ${stores} ON ${eq(stores.id, storeFormSubmissions.storeId)}
      WHERE ${and(
        eq(stores.sellerId, sellerId),
        isNull(stores.deletedAt),
        eq(storeFormSubmissions.status, "new"),
        storeId ? eq(storeFormSubmissions.storeId, storeId) : undefined,
      )}) AS forms`;
}

type CountsRow = Record<"orders" | "shipments" | "forms", string | number | null>;

export async function countSidebarItems(sellerId: string, scope: SidebarCountsScope): Promise<SidebarCounts> {
  const [row] = await db.execute<CountsRow>(sidebarCountsSql(sellerId, scope));
  const n = (value: string | number | null | undefined) => Number(value ?? 0);
  return {
    orders: n(row?.orders),
    shipping: n(row?.shipments),
    // New form submissions of the selected store (Website › Forms, P4-10); no store = every store of the seller.
    forms: n(row?.forms),
  };
}
