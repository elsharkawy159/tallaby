import { db, eq, inArray, orders, stores } from "@workspace/db";

export type OrderStoreRow = {
  id: string;
  /** null: a marketplace order (no store). */
  storeId: string | null;
  /** stores.seller_id of that store; null for a marketplace order. */
  storeSellerId: string | null;
};

/**
 * The store of each order and that store's owner, in one read (ROADMAP.md
 * F-09d): an action that takes only order ids authorizes the order's store
 * from this, never from anything the client sent. Ids that match no order are
 * simply missing. Never cached (rule 8).
 */
export async function loadOrderStores(orderIds: readonly string[]): Promise<OrderStoreRow[]> {
  if (orderIds.length === 0) return [];
  return db
    .select({ id: orders.id, storeId: orders.storeId, storeSellerId: stores.sellerId })
    .from(orders)
    .leftJoin(stores, eq(stores.id, orders.storeId))
    .where(inArray(orders.id, [...orderIds]));
}
