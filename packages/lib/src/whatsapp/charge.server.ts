/**
 * Charging the WhatsApp "order status messages" pack (ROADMAP.md F-127,
 * docs/whatsapp.md D3). Backend only.
 *
 * - Before a status message goes out, the wallet must be able to pay for the
 *   order (`canPayWhatsAppStatus`), because each message costs Tallaby money.
 * - The order is charged when its first status message is delivered, so a
 *   number without WhatsApp costs the seller nothing. The wallet claim
 *   (`<store>:whatsapp:order:<order>`) makes it once per order, however many
 *   messages or repeated webhooks there are.
 * - A cart reminder (F-158) is charged on its own delivery, per message.
 */
import { and, db, eq, isNull, storeAppInstalls, whatsappMessages } from "@workspace/db";
import { canPayStoreAppForOrder, chargeStoreAppsForOrder } from "../billing/app-billing.server";
import { chargeDeliveredCartReminder } from "../cart-reminders/cart-reminders-send.server";
import { WHATSAPP_APP } from "../order-messages/order-messages.lib";
import { CART_REMINDER_EVENT, isWhatsAppStatusEvent } from "./events.lib";

/** False when the seller's wallet can't pay: the pack then goes into its 3-day grace and the seller gets the bell. */
export async function canPayWhatsAppStatus(order: { sellerId: string; storeId: string; orderId: string }): Promise<boolean> {
  return canPayStoreAppForOrder({ ...order, appKey: WHATSAPP_APP });
}

/** Call after a message became delivered or read. Never throws: a failed charge is logged and Tallaby absorbs it. */
export async function chargeDeliveredWhatsAppStatus(messageId: string): Promise<void> {
  try {
    const [message] = await db
      .select({
        event: whatsappMessages.event,
        sellerId: whatsappMessages.sellerId,
        storeId: whatsappMessages.storeId,
        orderId: whatsappMessages.orderId,
        dedupeKey: whatsappMessages.dedupeKey,
        createdAt: whatsappMessages.createdAt,
      })
      .from(whatsappMessages)
      .where(eq(whatsappMessages.id, messageId))
      .limit(1);
    if (message?.event === CART_REMINDER_EVENT) return await chargeDeliveredCartReminder({ id: messageId, ...message });
    if (!message || !isWhatsAppStatusEvent(message.event)) return;
    const { sellerId, storeId, orderId } = message;
    if (!sellerId || !storeId || !orderId) return;
    await db.transaction(async (tx) => {
      const [install] = await tx
        .select({ cents: storeAppInstalls.priceUsdCents })
        .from(storeAppInstalls)
        .where(
          and(
            eq(storeAppInstalls.sellerId, sellerId),
            eq(storeAppInstalls.storeId, storeId),
            eq(storeAppInstalls.appKey, WHATSAPP_APP),
            isNull(storeAppInstalls.uninstalledAt),
          ),
        );
      if (!install) return;
      const { charged } = await chargeStoreAppsForOrder(tx, { sellerId, storeId, orderId, appKey: WHATSAPP_APP });
      // The message that took the order's charge shows it in the history and in Admin's revenue.
      if (charged > 0) await tx.update(whatsappMessages).set({ priceUsdCents: install.cents }).where(eq(whatsappMessages.id, messageId));
    });
  } catch (error) {
    console.error("[whatsapp] status charge failed", messageId, (error as Error)?.name);
  }
}
