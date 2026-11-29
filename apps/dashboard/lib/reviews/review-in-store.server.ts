import type { SQL } from "drizzle-orm";
import { and, db, eq, inArray, isNotNull, isNull, or, orderItems, orders, products, reviews, sql } from "@workspace/db";
import { productInStore } from "@workspace/lib/stores/scope/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The SQL condition "this `reviews` row belongs to store `storeId`" (stores
 * are separate, owner 2026-11-29). `reviews` has no store column, so:
 * - a product review: its product is in the store (`productInStore`, scope
 *   `managed`, as the Products page and sidebar count);
 * - a store review (no product): its order was placed on the store, or, for a
 *   marketplace order (no store), the review's seller sold a product of this
 *   store in it.
 * A malformed id matches nothing. It never checks the store against the
 * session: callers pass the sidebar's store (getSellerStores) or check it
 * with `storeOwnedBy`, and still filter `reviews.seller_id` on the session
 * seller. Adds no seller parameter (the marketplace branch correlates on
 * `reviews.seller_id`), so it fits the one-statement sidebar counts.
 */
export function reviewInStore(storeId: string, { catalogSplit }: { catalogSplit: boolean }): SQL {
  if (typeof storeId !== "string" || !UUID_RE.test(storeId)) return sql`false`;
  const inStore = productInStore(storeId, { catalogSplit, scope: "managed" });
  return or(
    and(isNotNull(reviews.productId), inArray(reviews.productId, db.select({ id: products.id }).from(products).where(inStore))),
    and(
      isNull(reviews.productId),
      or(
        inArray(reviews.orderId, db.select({ id: orders.id }).from(orders).where(eq(orders.storeId, storeId))),
        inArray(
          reviews.orderId,
          db
            .select({ id: orderItems.orderId })
            .from(orderItems)
            .innerJoin(orders, eq(orders.id, orderItems.orderId))
            .innerJoin(products, eq(products.id, orderItems.productId))
            .where(and(isNull(orders.storeId), eq(orderItems.sellerId, reviews.sellerId), inStore)),
        ),
      ),
    ),
  )!;
}
