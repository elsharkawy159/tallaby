import { db } from "@workspace/db";
import { isInOutbox } from "@workspace/db/outbox";
import type { GatewayWebhookResult } from "@workspace/lib/payments/store-gateways/server";
import { fulfillDigitalOrderItems } from "@workspace/lib/digital";
import { sendSellerLowStock, sendSellerNewOrders } from "./emails/seller-emails";
import { queueOrderWhatsApp } from "./whatsapp-order";

/**
 * A store gateway payment (the seller's own gateway or Tallaby Pay) moved the
 * order out of payment_processing: digital items, then the seller hears about
 * it. Runs after the commit; failures are logged, never rethrown. Nothing to
 * do when the work was saved with the payment (0219): the runner does it.
 */
export async function afterGatewayPayment(result: GatewayWebhookResult) {
  if (!result.paidOrderId) return;
  const orderId = result.paidOrderId;
  if (await paidOrderWorkIsSaved(orderId)) return;
  await fulfillDigitalOrderItems(orderId).catch((error) =>
    console.error("Digital fulfillment after store gateway payment failed:", error),
  );
  await sendSellerNewOrders(orderId)
    .then(() => sendSellerLowStock(orderId))
    .catch((error) => console.error("Seller emails after store gateway payment failed:", error));
  // The shopper's WhatsApp receipt (F-109); a no-op while WhatsApp is off, never throws.
  await queueOrderWhatsApp(orderId, "order_placed");
}

/** The paid order's follow-up work is in the outbox (`orderPaidJobs`, written with the payment). */
export function paidOrderWorkIsSaved(orderId: string): Promise<boolean> {
  return isInOutbox(db, { kind: "digital-delivery", refId: orderId });
}
