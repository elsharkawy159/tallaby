import { countUnreadSellerNotifications } from "@workspace/lib/notifications/server";
import { hiddenSellerNotificationTypes, type SellerNotificationType } from "@workspace/lib/notifications";
import { loadOrderAccessLock } from "@/lib/auth/require-seller.server";

/**
 * What the header bell hides for this seller (F-84): retired rows always, the
 * order-detail rows while orders are locked. Shared by the bell feed, the
 * mark-read route and anything else that shows the bell's unread count. The
 * seller id comes from the caller's session.
 */
export async function sellerBellView(sellerId: string): Promise<{ ordersLocked: boolean; hiddenTypes: readonly SellerNotificationType[] }> {
  const { ordersLocked } = await loadOrderAccessLock(sellerId);
  return { ordersLocked, hiddenTypes: hiddenSellerNotificationTypes(ordersLocked) };
}

/** The unread number the bell shows for this seller. */
export async function sellerBellUnreadCount(sellerId: string): Promise<number> {
  const { hiddenTypes } = await sellerBellView(sellerId);
  return countUnreadSellerNotifications(sellerId, hiddenTypes);
}
