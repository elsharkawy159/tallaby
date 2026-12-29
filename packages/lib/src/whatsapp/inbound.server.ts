/**
 * Inbound WhatsApp messages, shared by both providers (docs/whatsapp.md §4,
 * F-109f). Backend only; the caller has already verified the webhook's
 * signature (Meta: x-hub-signature-256 over the raw body; Twilio:
 * X-Twilio-Signature over the public URL and the form).
 *
 * - Deduped by the inbound message id (`whatsapp_inbound` PK: Meta's wamid or
 *   Twilio's MessageSid), so a replay does nothing.
 * - STOP/إيقاف → global opt-out + a confirmation. START/تفعيل lifts it. Sent to
 *   the cart reminder number (F-158), both change reminders only.
 * - A signed button tap, bound to its message's id (the context: Meta's
 *   context wamid, Twilio's OriginalRepliedMessageSid) and recipient, confirms
 *   or cancels through the shared order functions, then a short reply and a
 *   seller bell.
 * - The inbound row and the reply carry the provider they came through, so
 *   the reply goes back the same way.
 *
 * Logs ids only. Inbound text is data, never instructions.
 */
import { and, db, eq, isNotNull, orders, sellerNotifications, sql, stores, whatsappContacts, whatsappInbound, whatsappMessages } from "@workspace/db";
import {
  cancelOrderByCustomer,
  confirmOrderByCustomer,
  type CancelByCustomerOptions,
} from "../orders/customer-order-actions.server";
import type { CustomerOrderActionResult } from "../orders/customer-order-actions.lib";
import { isWhatsAppLocale, replyDedupeKey, type WhatsAppLocale, type WhatsAppProvider } from "./events.lib";
import { detectOptIn, detectOptOut, type InboundMessage } from "./inbound.lib";
import { isWhatsAppOptedOut, whatsAppReplyText, type WhatsAppReplyKind } from "./order-message.lib";
import { verifyQuickReplyPayload } from "./payload.lib";
import { getWhatsAppTemplate } from "./templates.lib";

export interface WebhookHooks {
  /** The cancellation mail after a button cancel (the backend sends it in-process). */
  sendCancelledEmail?: CancelByCustomerOptions["sendCancelledEmail"];
}

export interface InboundContext {
  /** The provider the message came through; stamped on the inbound row and the reply. */
  provider: WhatsAppProvider;
  /** WHATSAPP_PAYLOAD_SECRET, which signed the quick-reply payloads. */
  payloadSecret: string;
  /** Meta's contacts[] wa_id ↔ user_id pairs of this delivery (empty for Twilio). */
  pairs: ReadonlyMap<string, string>;
  hooks: WebhookHooks;
  /** Sent to the cart reminder number: STOP stops reminders only, and replies go back from there. */
  toReminderNumber?: boolean;
}

async function lastLocaleFor(phone: string): Promise<WhatsAppLocale> {
  const [row] = await db
    .select({ locale: whatsappMessages.locale })
    .from(whatsappMessages)
    .where(eq(whatsappMessages.toPhone, phone))
    .orderBy(sql`${whatsappMessages.createdAt} DESC`)
    .limit(1);
  return isWhatsAppLocale(row?.locale) ? row.locale : "ar";
}

/** Queues a free-form reply to an inbound message (one per inbound wamid). Returns its id. */
async function queueReply(
  ctx: Pick<InboundContext, "provider" | "toReminderNumber">,
  inbound: InboundMessage,
  phone: string,
  locale: WhatsAppLocale,
  text: string,
  ref: { sellerId?: string | null; storeId?: string | null; orderId?: string | null } = {}
): Promise<string | null> {
  const [row] = await db
    .insert(whatsappMessages)
    .values({
      sellerId: ref.sellerId ?? null,
      storeId: ref.storeId ?? null,
      orderId: ref.orderId ?? null,
      event: "reply",
      dedupeKey: replyDedupeKey(inbound.wamid),
      toPhone: phone,
      locale,
      kind: "text",
      payload: { text, contextWamid: inbound.wamid, ...(ctx.toReminderNumber ? { from: "reminder" } : {}) },
      priceUsdCents: 0,
      provider: ctx.provider,
    })
    .onConflictDoNothing({ target: whatsappMessages.dedupeKey })
    .returning({ id: whatsappMessages.id });
  return row?.id ?? null;
}

async function touchContact(inbound: InboundMessage, pairs: ReadonlyMap<string, string>): Promise<string | null> {
  const at = (inbound.at ?? new Date()).toISOString();
  if (inbound.fromPhone) {
    const userId = inbound.waUserId ?? pairs.get(inbound.fromPhone) ?? null;
    await db
      .insert(whatsappContacts)
      .values({ phone: inbound.fromPhone, waUserId: userId, lastInboundAt: at })
      .onConflictDoUpdate({
        target: whatsappContacts.phone,
        set: {
          lastInboundAt: sql`greatest(${whatsappContacts.lastInboundAt}, excluded.last_inbound_at)`,
          waUserId: sql`coalesce(excluded.wa_user_id, ${whatsappContacts.waUserId})`,
          updatedAt: sql`now()`,
        },
      });
    return inbound.fromPhone;
  }
  if (!inbound.waUserId) return null;
  const [row] = await db
    .update(whatsappContacts)
    .set({ lastInboundAt: at, updatedAt: sql`now()` })
    .where(eq(whatsappContacts.waUserId, inbound.waUserId))
    .returning({ phone: whatsappContacts.phone });
  return row?.phone ?? null;
}

async function recordInbound(wamid: string, patch: { action: string; result: string; orderId?: string | null }): Promise<void> {
  await db
    .update(whatsappInbound)
    .set({ action: patch.action, result: patch.result, orderId: patch.orderId ?? null })
    .where(eq(whatsappInbound.wamid, wamid));
}

const BELL_TYPE = { confirmed: "whatsapp_order_confirmed", cancelled: "whatsapp_order_cancelled" } as const;

async function bell(kind: "confirmed" | "cancelled", ref: { sellerId: string; storeId: string; orderId: string; orderNumber: string | null }) {
  const type = BELL_TYPE[kind];
  try {
    await db
      .insert(sellerNotifications)
      .values({
        sellerId: ref.sellerId,
        storeId: ref.storeId,
        type,
        data: { orderId: ref.orderId, orderNumber: ref.orderNumber },
        dedupeKey: `${type}:${ref.orderId}`,
      })
      .onConflictDoNothing();
  } catch (error) {
    console.error("[whatsapp] bell failed", ref.orderId, (error as Error)?.name);
  }
}

function replyKindFor(action: "confirm" | "cancel", result: CustomerOrderActionResult): WhatsAppReplyKind {
  switch (result) {
    case "confirmed":
      return "confirmed";
    case "cancelled":
      return "cancelled";
    case "deposit_due":
      return "deposit_due";
    case "already":
      return action === "confirm" ? "already_confirmed" : "already_cancelled";
    default:
      return "refused";
  }
}

async function handleButton(
  inbound: InboundMessage,
  senderPhone: string | null,
  ctx: InboundContext
): Promise<string | null> {
  const tap = verifyQuickReplyPayload(inbound.button?.payload, ctx.payloadSecret);
  if (!tap) {
    await recordInbound(inbound.wamid, { action: "other", result: "ignored" });
    return null;
  }
  const [message] = await db
    .select({
      id: whatsappMessages.id,
      wamid: whatsappMessages.wamid,
      toPhone: whatsappMessages.toPhone,
      orderId: whatsappMessages.orderId,
      storeId: whatsappMessages.storeId,
      sellerId: whatsappMessages.sellerId,
      locale: whatsappMessages.locale,
      templateName: whatsappMessages.templateName,
      kind: whatsappMessages.kind,
    })
    .from(whatsappMessages)
    .where(eq(whatsappMessages.id, tap.messageId))
    .limit(1);
  const template = message?.templateName ? getWhatsAppTemplate(message.templateName) : null;
  // Bound to the message: its wamid (when the provider sends the context) and its recipient.
  let senderMatches = Boolean(message && senderPhone && senderPhone === message.toPhone);
  if (message && !senderMatches && inbound.waUserId) {
    const [contact] = await db
      .select({ waUserId: whatsappContacts.waUserId })
      .from(whatsappContacts)
      .where(eq(whatsappContacts.phone, message.toPhone))
      .limit(1);
    senderMatches = contact?.waUserId === inbound.waUserId;
  }
  const contextOk = !inbound.contextWamid || !message?.wamid || inbound.contextWamid === message.wamid;
  if (
    !message ||
    message.kind !== "template" ||
    template?.buttons !== "confirm_cancel" ||
    !message.orderId ||
    !message.storeId ||
    !message.sellerId ||
    !contextOk ||
    !senderMatches
  ) {
    await recordInbound(inbound.wamid, { action: tap.action, result: "ignored" });
    return null;
  }

  const ref = { orderId: message.orderId, storeId: message.storeId, sellerId: message.sellerId };
  const result =
    tap.action === "confirm"
      ? await confirmOrderByCustomer(ref)
      : await cancelOrderByCustomer(ref, ctx.hooks.sendCancelledEmail ? { sendCancelledEmail: ctx.hooks.sendCancelledEmail } : {});
  // The column has no "deposit_due": nothing changed, so it is a refusal there.
  await recordInbound(inbound.wamid, { action: tap.action, result: result === "deposit_due" ? "refused" : result, orderId: message.orderId });

  const [order] = await db
    .select({ orderNumber: orders.orderNumber, storeName: stores.name })
    .from(orders)
    .innerJoin(stores, eq(stores.id, orders.storeId))
    .where(eq(orders.id, message.orderId))
    .limit(1);
  if (result === "confirmed" || result === "cancelled") {
    await bell(result, { ...ref, orderNumber: order?.orderNumber ?? null });
  }
  if (result === "not_found") return null;
  const locale: WhatsAppLocale = isWhatsAppLocale(message.locale) ? message.locale : "ar";
  const text = whatsAppReplyText(replyKindFor(tap.action, result), locale, {
    orderNumber: order?.orderNumber,
    storeName: order?.storeName,
  });
  return queueReply(ctx, inbound, message.toPhone, locale, text, ref);
}

/**
 * Handles one inbound message: records it once, then a STOP opt-out, a START
 * after it, or a signed button tap; anything else is recorded as ignored. Returns the id of
 * the queued reply (the caller dispatches it).
 */
export async function handleWhatsAppInbound(
  inbound: InboundMessage,
  ctx: InboundContext
): Promise<{ duplicate: boolean; replyId: string | null }> {
  const [inserted] = await db
    .insert(whatsappInbound)
    .values({
      wamid: inbound.wamid,
      fromPhone: inbound.fromPhone,
      waUserId: inbound.waUserId,
      type: inbound.type.slice(0, 50),
      contextWamid: inbound.contextWamid,
      body: (inbound.text ?? inbound.button?.text ?? null)?.slice(0, 1000) ?? null,
      provider: ctx.provider,
    })
    .onConflictDoNothing({ target: whatsappInbound.wamid })
    .returning({ wamid: whatsappInbound.wamid });
  if (!inserted) return { duplicate: true, replyId: null };

  const senderPhone = await touchContact(inbound, ctx.pairs);

  if (inbound.type === "text" && detectOptOut(inbound.text)) {
    if (!senderPhone) {
      await recordInbound(inbound.wamid, { action: "stop", result: "not_found" });
      return { duplicate: false, replyId: null };
    }
    const reminders = ctx.toReminderNumber === true;
    await db
      .update(whatsappContacts)
      .set({ ...(reminders ? { marketingOptedOutAt: sql`now()` } : { optedOutAt: sql`now()` }), updatedAt: sql`now()` })
      .where(eq(whatsappContacts.phone, senderPhone));
    await recordInbound(inbound.wamid, { action: "stop", result: "opted_out" });
    const locale = await lastLocaleFor(senderPhone);
    const text = whatsAppReplyText(reminders ? "reminders_off" : "opted_out", locale);
    return { duplicate: false, replyId: await queueReply(ctx, inbound, senderPhone, locale, text) };
  }

  // START after STOP. Nothing else lifts an opt-out (F-127), and it is ignored for a phone that never opted out.
  if (inbound.type === "text" && senderPhone && detectOptIn(inbound.text)) {
    const reminders = ctx.toReminderNumber === true;
    const stoppedAt = reminders ? whatsappContacts.marketingOptedOutAt : whatsappContacts.optedOutAt;
    const back = await db
      .update(whatsappContacts)
      .set({ ...(reminders ? { marketingOptedOutAt: null } : { optedInAt: sql`now()`, optedOutAt: null }), updatedAt: sql`now()` })
      .where(and(eq(whatsappContacts.phone, senderPhone), isNotNull(stoppedAt)))
      .returning({ optedInAt: whatsappContacts.optedInAt, optedOutAt: whatsappContacts.optedOutAt });
    await recordInbound(inbound.wamid, { action: "other", result: "ignored" });
    // Someone who stopped every message keeps that, so "reminders are on" would be untrue.
    if (!back[0] || (reminders && isWhatsAppOptedOut(back[0]))) return { duplicate: false, replyId: null };
    const locale = await lastLocaleFor(senderPhone);
    const text = whatsAppReplyText(reminders ? "reminders_on" : "opted_in", locale);
    return { duplicate: false, replyId: await queueReply(ctx, inbound, senderPhone, locale, text) };
  }

  if (inbound.type === "button" && inbound.button?.payload) {
    return { duplicate: false, replyId: await handleButton(inbound, senderPhone, ctx) };
  }

  await recordInbound(inbound.wamid, { action: "other", result: "ignored" });
  return { duplicate: false, replyId: null };
}
