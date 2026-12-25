import { db, eq, orders } from "@workspace/db";
import type { ClaimedOutboxRow, OutboxKind } from "@workspace/db/outbox";
import { fulfillDigitalOrderItems } from "@workspace/lib/digital";
import { tryAutoShipOrderWithBosta } from "@workspace/lib/shipping/bosta-ship";
import { WHATSAPP_EVENTS } from "@workspace/lib/whatsapp";
import { z } from "zod";
import { sendDigitalDelivery, sendRefundIssued } from "../lib/emails/customer-emails";
import { sendOrderConfirmation, sendOrderStatusEmails, sendSellerOrderPlaced } from "../lib/emails/order-event-emails";
import type { SendOnceResult } from "../lib/emails/send-once";
import { isTestOrder } from "@workspace/lib/orders/test-order";
import { queueOrderWhatsApp } from "../lib/whatsapp-order";
import { isOldNews, PermanentJobError } from "./outbox.lib";

/**
 * What each kind of outbox work does. A handler can run twice (a crash, a lost
 * lease), so each leans on a claim that already exists: `email_deliveries`,
 * the WhatsApp row's dedupe key, the per-order lock of digital delivery,
 * Bosta's shipment claim. It returns why it did nothing, or null when it did
 * the work, and throws to be tried again.
 */
type Handler = (row: ClaimedOutboxRow, order: { storeId: string | null; status: string | null }) => Promise<string | null>;

const OLD_NEWS = "order_moved_on";

const statusSchema = z.object({
  event: z.enum(["shipped", "delivered", "cancelled"]),
  cancelledBy: z.enum(["customer", "seller", "system"]),
});
const refundSchema = z.object({
  method: z.enum(["wallet", "original", "manual"]),
  amount: z.union([z.string(), z.number()]).nullable(),
});
const whatsAppSchema = z.object({ event: z.enum(WHATSAPP_EVENTS) });
const linksSchema = z.object({ digitalOrderIds: z.array(z.string().uuid()).min(1).max(100) });

function read<T>(schema: z.ZodType<T>, payload: unknown): T {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) throw new PermanentJobError("invalid payload");
  return parsed.data;
}

/** Null when something was sent (now or before), else why nothing was. */
export function sendOutcome(results: readonly (SendOnceResult | null | undefined)[]): string | null {
  const real = results.filter((result): result is SendOnceResult => Boolean(result));
  // Another process holds the claim: it may still fail and give it back.
  if (real.some((result) => result.status === "duplicate" && result.inProgress)) throw new Error("the same email is being sent");
  // The settings couldn't be read, which is not the seller saying no.
  if (real.some((result) => result.status === "skipped" && result.reason === "check_failed")) throw new Error("the email settings could not be read");
  if (real.some((result) => result.status !== "skipped")) return null;
  const reasons = new Set(real.map((result) => (result.status === "skipped" ? result.reason : "")));
  return [...reasons].join(", ") || "nothing_to_send";
}

const HANDLERS: Record<OutboxKind, Handler> = {
  "order-confirmation-email": async (row, order) =>
    isOldNews("placed", order.status) ? OLD_NEWS : sendOutcome([await sendOrderConfirmation(row.refId)]),

  "seller-order-email": async (row) => {
    const { sellers, lowStock } = await sendSellerOrderPlaced(row.refId);
    return sendOutcome([...Object.values(sellers), ...Object.values(lowStock)]);
  },

  "order-status-email": async (row, order) => {
    const { event, cancelledBy } = read(statusSchema, row.payload);
    if (isOldNews(event, order.status)) return OLD_NEWS;
    const { customer, sellers } = await sendOrderStatusEmails(row.refId, event, cancelledBy);
    return sendOutcome([customer, ...Object.values(sellers ?? {})]);
  },

  "refund-email": async (row) => {
    const { method, amount } = read(refundSchema, row.payload);
    if (await isTestOrder(row.refId)) return "test_order";
    return sendOutcome([await sendRefundIssued(row.refId, { method, amount })]);
  },

  "order-whatsapp": async (row, order) => {
    const { event } = read(whatsAppSchema, row.payload);
    if (isOldNews(event, order.status)) return OLD_NEWS;
    const result = await queueOrderWhatsApp(row.refId, event);
    if (result.queued || result.reason === "duplicate") return null;
    if (result.reason === "error" || result.reason === "settings_unavailable") throw new Error("the WhatsApp message could not be queued");
    return result.reason;
  },

  "digital-delivery": async (row) => {
    const result = await fulfillDigitalOrderItems(row.refId);
    if (!result.success) throw new PermanentJobError(result.error);
    return result.data.length > 0 ? null : "nothing_to_deliver";
  },

  "digital-delivery-email": async (row) => {
    const { digitalOrderIds } = read(linksSchema, row.payload);
    return sendOutcome([await sendDigitalDelivery(row.refId, digitalOrderIds)]);
  },

  "bosta-auto-ship": async (row, order) => {
    if (!order.storeId || !row.sellerId) return "no_store";
    const result = await tryAutoShipOrderWithBosta(order.storeId, row.refId, row.sellerId);
    // A refusal is on the shipment for the seller to see, and its own sweep retries what is safe to retry.
    return result.ok ? null : result.error;
  },
};

/** Does one row's work, after checking the row against its order: the order says whose store it is, not the row. */
export async function handleOutboxRow(row: ClaimedOutboxRow, kind: OutboxKind): Promise<string | null> {
  const [order] = await db.select({ storeId: orders.storeId, status: orders.status }).from(orders).where(eq(orders.id, row.refId)).limit(1);
  if (!order) return "order_deleted";
  if (row.storeId !== null && row.storeId !== order.storeId) throw new PermanentJobError("the order is of another store");
  return HANDLERS[kind](row, order);
}
