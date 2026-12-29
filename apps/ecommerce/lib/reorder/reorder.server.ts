import { and, cartItems, carts, db, eq, inArray, orderItems, orders, products, productVariants, sql } from "@workspace/db";
import { isUuid } from "@workspace/lib/catalog-share";
import { getCurrentUserId } from "@/lib/get-current-user-id";
import { productShownInStore } from "@workspace/lib/stores/scope/server";
import { activeCartWhere, getCartScope, isRequestStoreOffline, type CartScope } from "@/lib/storefront.server";
import { isSwitchOn } from "@/lib/platform-switches.server";
import { buildReorderLines, reorderCartKey, type ReorderPlan, type ReorderProduct } from "./reorder.lib";
import { parseCustomerInputsSnapshot } from "@workspace/lib/products/customer-fields";
import { applyBundleAvailability } from "@workspace/lib/products/bundles/server";

/**
 * "Order again" (ROADMAP.md F-01e, store part). Only on a store host, only
 * the order's owner (the session or guest-cookie user that placed it), and
 * only an order placed on THIS store. Everything is read fresh (no cache:
 * carts and orders are never cached, CLAUDE.md rule 8).
 */

type Owned = { userId: string; scope: CartScope };

/** The current user and store when this order may be re-ordered here, else null. */
export async function reorderAccess(orderId: string): Promise<Owned | null> {
  if (!isUuid(orderId)) return null;
  const [userId, scope] = await Promise.all([getCurrentUserId(), getCartScope()]);
  if (!userId || !scope) return null;
  if (await isRequestStoreOffline()) return null;
  const [row] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId), eq(orders.storeId, scope.storeId)))
    .limit(1);
  return row ? { userId, scope } : null;
}

/** What "Order again" would put in the cart now. */
export async function planReorder(orderId: string, { userId, scope }: Owned): Promise<ReorderPlan> {
  const items = await db
    .select({ productId: orderItems.productId, variantId: orderItems.variantId, quantity: orderItems.quantity, customerInputs: orderItems.customerInputs })
    .from(orderItems)
    .where(and(eq(orderItems.orderId, orderId), eq(orderItems.sellerId, scope.sellerId)));
  const ids = [...new Set(items.map((item) => item.productId))];
  if (!ids.length) return { lines: [], skipped: [], capped: 0 };
  const catalogSplit = await isSwitchOn("stores_catalog_split");

  const [productRows, variants, cart] = await Promise.all([
    db
      .select({
        id: products.id,
        sellerId: products.sellerId,
        status: products.status,
        deletedAt: products.deletedAt,
        quantity: products.quantity,
        trackStock: products.trackStock,
        isBundle: products.isBundle,
        // What the store shows (productInStore, scope shown): every product in "all" mode, its picks in
        // "selected" mode, its own products after the catalog split. Nested, so this no-join select keeps
        // the table name on the outer columns (packages/db/src/drizzle/outer-column.test.ts).
        inCatalog: sql<boolean>`${productShownInStore({ storeId: scope.storeId, catalogSplit })}`,
      })
      .from(products)
      .where(and(inArray(products.id, ids), eq(products.sellerId, scope.sellerId))),
    db
      .select({ id: productVariants.id, productId: productVariants.productId, stock: productVariants.stock })
      .from(productVariants)
      .where(inArray(productVariants.productId, ids)),
    db
      .select({ productId: cartItems.productId, variant: cartItems.variant, quantity: cartItems.quantity })
      .from(cartItems)
      .innerJoin(carts, eq(carts.id, cartItems.cartId))
      .where(activeCartWhere(userId, scope)),
  ]);

  // A bundle's stock is its items' (0188, F-07f).
  const rows = await applyBundleAvailability(scope.storeId, productRows);
  const list: ReorderProduct[] = rows.map((row) => ({
    id: row.id,
    sellerId: row.sellerId,
    status: row.status,
    deletedAt: row.deletedAt,
    quantity: Number(row.quantity ?? 0) || 0,
    trackStock: row.trackStock,
    inCatalog: Boolean(row.inCatalog),
    variants: variants.filter((v) => v.productId === row.id).map((v) => ({ id: v.id, stock: Number(v.stock ?? 0) || 0 })),
  }));
  const inCart = new Map<string, number>();
  for (const line of cart) {
    const key = reorderCartKey(line.productId, (line.variant as { id?: string } | null)?.id ?? null);
    inCart.set(key, (inCart.get(key) ?? 0) + (Number(line.quantity) || 0));
  }
  const ordered = items.map((item) => ({ ...item, customerInputs: parseCustomerInputsSnapshot(item.customerInputs) }));
  return buildReorderLines(ordered, list, { sellerId: scope.sellerId, inCart });
}
