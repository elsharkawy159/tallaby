"use server";

import { cartItems, db, eq } from "@workspace/db";
import { loadCartReminderLines, readCartReminderToken } from "@workspace/lib/cart-reminders/link";
import { createRateLimiter } from "@workspace/lib/http/rate-limit";
import { addToCart } from "@/actions/cart";
import { getCurrentUserId } from "@/lib/get-current-user-id";
import { activeCartWhere, getCartScope, isRequestStoreOffline } from "@/lib/storefront.server";

/** Each link refills a cart at most this often, whoever opens it. */
const restoreLimiter = createRateLimiter({ limit: 5, windowMs: 60_000 });

/**
 * The button of a cart reminder (ROADMAP.md F-158): puts the reminder's products
 * back into this visitor's cart, which matters when they open it on another
 * device. The signed token names the reminder; the store comes from the request
 * host and must be the reminder's own. Only an empty cart is filled, through the
 * same `addToCart` as any visitor, so today's prices, stock and store rules
 * apply. It never signs anyone in and never returns who the reminder was for.
 */
export async function restoreReminderCart(token: string): Promise<{ restored: boolean }> {
  try {
    const sendId = readCartReminderToken(token);
    const scope = sendId ? await getCartScope() : null;
    if (!sendId || !scope || !restoreLimiter.check(`cart-restore:${sendId}`) || (await isRequestStoreOffline())) return { restored: false };

    const userId = await getCurrentUserId();
    if (userId) {
      const cart = await db.query.carts.findFirst({
        where: activeCartWhere(userId, scope),
        columns: { id: true },
        with: { cartItems: { where: eq(cartItems.savedForLater, false), columns: { id: true }, limit: 1 } },
      });
      if (cart?.cartItems.length) return { restored: false };
    }

    let restored = false;
    for (const line of await loadCartReminderLines(sendId, scope.storeId)) {
      // One that sold out or left the store is skipped; the rest still come back.
      const added = await addToCart({ productId: line.productId, quantity: line.quantity, ...(line.variantId ? { variantId: line.variantId } : {}) });
      restored ||= added.success;
    }
    return { restored };
  } catch (error) {
    console.error("[cart-restore] failed", (error as Error)?.name);
    return { restored: false };
  }
}
