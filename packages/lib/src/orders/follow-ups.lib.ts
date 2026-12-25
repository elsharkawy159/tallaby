import type { OutboxJob } from "@workspace/db/outbox";

/**
 * The follow-up work of an order's events (docs/plans/redis-bullmq.md §7.4),
 * as outbox jobs. Write them with `enqueueOutbox(tx, …)` in the transaction of
 * the event; when that answers false, send directly after the commit, as
 * before the outbox. The backend's handlers apply every gate again (settings,
 * mutes, test orders, one message per event).
 */

export type OrderRef = { orderId: string; storeId: string | null; sellerId?: string | null };

type StatusEvent = Extract<OutboxJob, { kind: "order-status-email" }>["payload"];
type WhatsAppEvent = Extract<OutboxJob, { kind: "order-whatsapp" }>["payload"]["event"];

const about = ({ orderId, storeId, sellerId }: OrderRef) => ({ refId: orderId, storeId, sellerId: sellerId ?? null });

export const orderWhatsAppJob = (order: OrderRef, event: WhatsAppEvent): OutboxJob => ({
  kind: "order-whatsapp",
  ...about(order),
  payload: { event },
});

/**
 * A new order. A test order's buyer gets nothing (F-76). While an order waits
 * for an online payment only the confirmation goes out: `orderPaidJobs` tells
 * the seller and sends the WhatsApp receipt once it is paid.
 */
export function orderPlacedJobs(order: OrderRef, { isTest, awaitingPayment }: { isTest: boolean; awaitingPayment: boolean }): OutboxJob[] {
  return [
    ...(isTest ? [] : [{ kind: "order-confirmation-email", ...about(order) } satisfies OutboxJob]),
    ...(awaitingPayment ? [] : [{ kind: "seller-order-email", ...about(order) } satisfies OutboxJob]),
    ...(awaitingPayment || isTest ? [] : [orderWhatsAppJob(order, "order_placed")]),
  ];
}

/** An online payment confirmed the order: its download links, then the seller and the shopper hear about it. */
export function orderPaidJobs(order: OrderRef): OutboxJob[] {
  return [
    { kind: "digital-delivery", ...about(order) },
    { kind: "seller-order-email", ...about(order) },
    orderWhatsAppJob(order, "order_placed"),
  ];
}

/** An order moved: its status email, its WhatsApp message, or both. */
export function orderStatusJobs(
  order: OrderRef,
  { email, cancelledBy, whatsApp }: { email?: StatusEvent["event"] | null; cancelledBy: StatusEvent["cancelledBy"]; whatsApp?: WhatsAppEvent | null },
): OutboxJob[] {
  return [
    ...(email ? [{ kind: "order-status-email", ...about(order), payload: { event: email, cancelledBy } } satisfies OutboxJob] : []),
    ...(whatsApp ? [orderWhatsAppJob(order, whatsApp)] : []),
  ];
}
