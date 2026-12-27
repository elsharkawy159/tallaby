/**
 * What must still be true when a cart reminder goes out, and its charge
 * (ROADMAP.md F-158). Backend only. The run plans reminders
 * (cart-reminders-run.server.ts); the WhatsApp dispatcher and the email sender
 * ask here again right before sending, because the shopper may have ordered or
 * opted out since.
 *
 * Money: a reminder costs the seller only once it left Tallaby (WhatsApp:
 * delivered; email: accepted by the mail provider). The usage event is the
 * reminder's id, so a repeated webhook or run never charges twice.
 */
import { db, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { chargeAppUsage, lockAppUsageRoom, type AppUsageResult } from "../billing/app-billing.server";
import { isSwitchOn } from "../stores/platform-switches.server";
import {
  CART_REMINDER_APPS,
  CART_REMINDER_MAX_LATE_HOURS,
  cartReminderSendIdOf,
  isWithinCartReminderHours,
  type CartReminderChannel,
} from "./cart-reminders.lib";

const rowsOf = (result: unknown) => [...(result as Iterable<Record<string, unknown>>)];

/** A message handed to WhatsApp may still arrive, and be charged, for this long. */
export const CART_REMINDER_UNCHARGED_DAYS = 3;

/** A store that sells: `st` is `stores`. */
export const liveStoreSql = sql`st.deleted_at IS NULL AND st.status = 'active' AND st.site_status = 'published'`;

/** Who a lead's reminder goes to: the phone in WhatsApp's form, or the email. `l` is `store_checkout_leads`. */
export const recipientSql = (channel: CartReminderChannel): SQL => (channel === "whatsapp" ? sql`('20' || substr(l.phone, 2))` : sql`lower(l.email)`);

/**
 * The checkout the cart went on with. A shopper who corrects their phone leaves
 * a second lead for the same cart: only the latest is reminded, never the wrong
 * number.
 */
export const latestLeadOfCartSql = sql`
  NOT EXISTS (SELECT 1 FROM store_checkout_leads nl
               WHERE nl.cart_id = l.cart_id AND nl.store_id = l.store_id AND nl.id <> l.id
                 AND (nl.updated_at, nl.id) > (l.updated_at, l.id))`;

/**
 * Whether this shopper may be reminded on the channel; `l` is
 * `store_checkout_leads`. No: the seller stopped messages to them or blocked
 * their phone, or they opted out. WhatsApp goes to Egyptian numbers only (other
 * countries cost different amounts).
 */
export function mayRemindSql(channel: CartReminderChannel): SQL {
  const notStopped = sql`
    NOT EXISTS (SELECT 1 FROM store_message_mutes mm
                 WHERE mm.store_id = l.store_id
                   AND mm.customer_key IN ('p:' || ltrim(l.phone, '+'), 'u:' || l.user_id::text))
    AND NOT EXISTS (SELECT 1 FROM store_blocked_phones bp WHERE bp.store_id = l.store_id AND bp.phone = l.phone)`;
  if (channel === "whatsapp") {
    return sql`l.phone ~ '^01[0125][0-9]{8}$' AND ${notStopped}
      AND NOT EXISTS (SELECT 1 FROM whatsapp_contacts wc
                       WHERE wc.phone = '20' || substr(l.phone, 2)
                         AND (wc.marketing_opted_out_at IS NOT NULL
                              OR (wc.opted_out_at IS NOT NULL AND (wc.opted_in_at IS NULL OR wc.opted_in_at <= wc.opted_out_at))))`;
  }
  return sql`l.email IS NOT NULL AND position('@' IN l.email) > 1 AND ${notStopped}
    AND NOT EXISTS (SELECT 1 FROM store_email_unsubscribes eu WHERE eu.store_id = l.store_id AND eu.email = lower(l.email))
    -- By address too: someone who opted out in their account may check out as a guest.
    AND NOT EXISTS (SELECT 1 FROM users u WHERE (u.id = l.user_id OR u.email = lower(l.email)) AND u.receive_marketing_emails = false)`;
}

export type CartReminderRef = { sendId: string; sellerId: string; storeId: string; channel: CartReminderChannel };

/**
 * Reminders of this store not charged yet that go out before this one, so
 * messages sent at once never spend the same last pounds. Both apps count: they
 * share the wallet and the price. WhatsApp ones are uncharged until delivered.
 */
function ahead({ sendId, storeId, channel }: CartReminderRef): SQL {
  return sql`
    SELECT count(*)::int AS n
      FROM store_cart_reminder_sends s
      LEFT JOIN whatsapp_messages m ON m.id = s.message_id
     WHERE s.store_id = ${storeId}::uuid
       AND s.created_at > now() - make_interval(days => ${CART_REMINDER_UNCHARGED_DAYS}::int)
       AND (m.status IN ('sent', 'unknown')
            OR (coalesce(m.status, s.status) IN ('sending', 'pending') AND (s.channel <> ${channel} OR s.id < ${sendId}::uuid)))`;
}

/** The reason not to send this reminder any more, or null to send it. */
export async function cartReminderSkip(ref: CartReminderRef, now: Date = new Date()): Promise<string | null> {
  const app = CART_REMINDER_APPS[ref.channel];
  if (!(await isSwitchOn(app))) return "switched_off";
  if (!isWithinCartReminderHours(now)) return "outside_hours";
  const [row] = rowsOf(
    await db.execute(sql`
      SELECT (l.id IS NOT NULL AND l.order_id IS NULL AND ${latestLeadOfCartSql}) AS open,
             s.created_at > now() - make_interval(hours => ${CART_REMINDER_MAX_LATE_HOURS}::int) AS fresh,
             coalesce(s.recipient = ${recipientSql(ref.channel)}, false) AS same_contact,
             (${liveStoreSql}) AS live,
             coalesce(${mayRemindSql(ref.channel)}, false) AS allowed
        FROM store_cart_reminder_sends s
        JOIN stores st ON st.id = s.store_id AND st.seller_id = s.seller_id
        LEFT JOIN store_checkout_leads l ON l.id = s.lead_id
       WHERE s.id = ${ref.sendId}::uuid AND s.store_id = ${ref.storeId}::uuid AND s.seller_id = ${ref.sellerId}::uuid
         AND s.channel = ${ref.channel}
    `),
  );
  if (!row) return "not_found";
  if (row.open !== true) return "cart_closed";
  if (row.fresh !== true) return "too_late";
  if (row.same_contact !== true) return "contact_changed";
  if (row.live !== true) return "store_offline";
  if (row.allowed !== true) return "opted_out";
  // Last, so only a message that would really go out asks the wallet.
  const room = await db.transaction(async (tx) => {
    const payable = await lockAppUsageRoom(tx, { sellerId: ref.sellerId, storeId: ref.storeId, appKey: app }, now);
    if (!payable) return payable;
    const [before] = rowsOf(await tx.execute(ahead(ref)));
    return payable - Number(before?.n ?? 0);
  });
  if (room === null) return "app_removed";
  return room > 0 ? null : "insufficient_balance";
}

/**
 * `cartReminderSkip`, for a send that then stops: a reminder that never leaves
 * gives the cart its turn back. The run asks the same questions, so it plans the
 * cart again only once the reason is gone.
 */
export async function gateCartReminder(ref: CartReminderRef): Promise<string | null> {
  const reason = await cartReminderSkip(ref);
  if (reason) await db.execute(sql`UPDATE store_cart_reminder_sends SET lead_id = NULL WHERE id = ${ref.sendId}::uuid`);
  return reason;
}

/** The dispatcher's gate for a queued WhatsApp reminder. */
export async function cartReminderMessageSkip(row: { id: string; seller_id: string | null; store_id: string | null }): Promise<string | null> {
  if (!row.seller_id || !row.store_id) return "no_store";
  const [send] = rowsOf(await db.execute(sql`SELECT id FROM store_cart_reminder_sends WHERE message_id = ${row.id}::uuid`));
  if (!send) return "not_found";
  return gateCartReminder({ sendId: String(send.id), sellerId: row.seller_id, storeId: row.store_id, channel: "whatsapp" });
}

/** Charges one reminder that went out. An app removed in the meantime still pays for it; a wallet that can't pay is forgiven. */
export async function chargeCartReminder(ref: CartReminderRef & { since: Date }): Promise<AppUsageResult> {
  return chargeAppUsage({
    sellerId: ref.sellerId,
    storeId: ref.storeId,
    appKey: CART_REMINDER_APPS[ref.channel],
    eventId: ref.sendId,
    since: ref.since,
  });
}

/** After WhatsApp delivered a reminder: the charge, and what it brought in on the message row (Admin's revenue). */
export async function chargeDeliveredCartReminder(message: {
  id: string;
  dedupeKey: string;
  sellerId: string | null;
  storeId: string | null;
  createdAt: string;
}): Promise<void> {
  const sendId = cartReminderSendIdOf(message.dedupeKey);
  if (!sendId || !message.sellerId || !message.storeId) return;
  const ref = { sendId, sellerId: message.sellerId, storeId: message.storeId, channel: "whatsapp" as const };
  const result = await chargeCartReminder({ ...ref, since: new Date(message.createdAt) });
  if (!result.charged) return;
  await db.execute(sql`
    UPDATE whatsapp_messages m
       SET price_usd_cents = i.price_usd_cents
      FROM (SELECT price_usd_cents FROM store_app_installs
             WHERE store_id = ${ref.storeId}::uuid AND app_key = ${CART_REMINDER_APPS.whatsapp}
             ORDER BY installed_at DESC LIMIT 1) i
     WHERE m.id = ${message.id}::uuid
  `);
}
