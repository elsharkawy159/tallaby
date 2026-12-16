"use server";

import { cartItems, db, eq } from "@workspace/db";
import { getCurrentUserId } from "@/lib/get-current-user-id";
import { getStorefrontDeliveryEstimate, type StorefrontDeliveryEstimate } from "@/lib/shipping.server";
import { activeCartWhere, getCartScope } from "@/lib/storefront.server";

/**
 * The cart page's "Delivery from X" (F-150) for this request's own store and
 * this customer's cart. The store comes from the request host, the cart from
 * the session; nothing from the client. Never cached (rule 8). Null when there
 * is nothing to show (marketplace cart, no zones, Tallaby shipping, an error).
 */
export async function getCartDeliveryEstimate(): Promise<StorefrontDeliveryEstimate | null> {
  try {
    const [userId, scope] = await Promise.all([getCurrentUserId(), getCartScope()]);
    if (!userId || !scope) return null;
    // One query: the cart with the fields the quote reads.
    const cart = await db.query.carts.findFirst({
      where: activeCartWhere(userId, scope),
      columns: { id: true },
      with: {
        cartItems: {
          where: eq(cartItems.savedForLater, false),
          columns: { productId: true, quantity: true, price: true, sellerId: true, variant: true },
          with: {
            product: {
              columns: { sellerId: true, productType: true, freeDelivery: true },
              with: { seller: { columns: { freeDelivery: true } } },
            },
          },
        },
      },
    });
    if (!cart || cart.cartItems.length === 0) return null;
    return await getStorefrontDeliveryEstimate(scope.storeId, cart.cartItems);
  } catch (error) {
    console.error("[cart-delivery] failed", (error as Error)?.name);
    return null;
  }
}
