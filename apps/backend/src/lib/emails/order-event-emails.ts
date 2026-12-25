import type { CancelledBy } from "@workspace/emails";
import { isTestOrder } from "@workspace/lib/orders/test-order";
import { EMAIL_TYPES } from "../email-delivery";
import { buildOrderConfirmation, sendOrderCancelled, sendOrderDelivered, sendOrderShipped } from "./customer-emails";
import { sendSellerLowStock, sendSellerNewOrders, sendSellerOrderCancelled } from "./seller-emails";
import { sendOnce, type SendOnceResult } from "./send-once";

/**
 * The emails of an order's events, shared by the internal email routes and the
 * outbox handlers. Every one re-reads the order and goes out once.
 */

/** The customer's confirmation. A test order (F-76) sends its buyer nothing. */
export async function sendOrderConfirmation(orderId: string): Promise<SendOnceResult> {
  if (await isTestOrder(orderId)) return { status: "skipped", reason: "test_order" };
  const built = await buildOrderConfirmation(orderId);
  if (!built.ok) return { status: "skipped", reason: built.status === 404 ? "not_found" : "no_email" };
  return sendOnce({
    emailType: EMAIL_TYPES.orderConfirmation,
    referenceId: orderId,
    order: { id: orderId, storeId: built.ctx.order.storeId ?? null },
    recipient: built.recipient,
    subject: built.subject,
    content: built.content,
    metadata: { orderNumber: built.ctx.order.orderNumber },
    // A storefront order is sent under the store's name (replies go to its support address).
    ...built.sender,
  });
}

/**
 * "New order" and low stock, to the order's sellers. Orders still waiting for
 * an online payment are skipped until it confirms them.
 */
export async function sendSellerOrderPlaced(orderId: string) {
  const sellers = await sendSellerNewOrders(orderId);
  const lowStock = await sendSellerLowStock(orderId);
  return { sellers, lowStock };
}

/** Shipped, delivered or cancelled: the customer's mail and, on a cancel, the sellers'. */
export async function sendOrderStatusEmails(
  orderId: string,
  event: "shipped" | "delivered" | "cancelled",
  cancelledBy: CancelledBy,
): Promise<{ customer: SendOnceResult | null; sellers?: Record<string, SendOnceResult> }> {
  // The buyer of a test order (F-76) is the seller trying their store.
  const testOrder = await isTestOrder(orderId);
  if (event === "shipped") return { customer: testOrder ? null : await sendOrderShipped(orderId) };
  if (event === "delivered") return { customer: testOrder ? null : await sendOrderDelivered(orderId) };
  const customer = testOrder ? null : await sendOrderCancelled(orderId, cancelledBy);
  return { customer, sellers: await sendSellerOrderCancelled(orderId, cancelledBy) };
}
