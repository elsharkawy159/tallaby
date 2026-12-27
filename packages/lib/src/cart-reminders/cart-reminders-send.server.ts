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
  cartReminderSendIdOf,
  isWithinCartReminderHours,
  type CartReminderChannel,
} from "./cart-reminders.lib";

const rowsOf = (result: unknown) => [...(result as Iterable<Record<string, unknown>>)];

/** A message handed to WhatsApp may still arrive, and be charged, for this long. */
export const CART_REMINDER_UNCHARGED_DAYS = 3;

/** A store that sells: `st` is `stores`. */
export const liveStoreSql = sql`st.deleted_at IS NULL AND st.status = 'active' AND st.site_status = 'published'`;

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
    AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = l.user_id AND u.receive_marketing_emails = false)`;
}

export type CartReminderRef = { sendId: string; sellerId: string; storeId: string; channel: CartReminderChannel };

/**
 * Reminders of this store not charged yet that go out before this one, so ten
 * messages sent at once never spend the same last pounds. WhatsApp ones are
 * uncharged until delivered.
 */
function ahead({ sendId, storeId, channel }: CartReminderRef): SQL {
  return channel === "email"
    ? sql`SELECT count(*)::int AS n FROM store_cart_reminder_sends s
           WHERE s.store_id = ${storeId}::uuid AND s.channel = 'email' AND s.status = 'pending' AND s.id < ${sendId}::uuid`
    : sql`SELECT count(*)::int AS n
            FROM store_cart_reminder_sends s
            JOIN whatsapp_messages m ON m.id = s.message_id
           WHERE s.store_id = ${storeId}::uuid AND s.channel = 'whatsapp'
             AND s.created_at > now() - make_interval(days => ${CART_REMINDER_UNCHARGED_DAYS}::int)
             AND (m.status IN ('sent', 'unknown') OR (m.status = 'sending' AND s.id < ${sendId}::uuid))`;
}

/** The reason not to send this reminder any more, or null to send it. */
export async function cartReminderSkip(ref: CartReminderRef, now: Date = new Date()): Promise<string | null> {
  const app = CART_REMINDER_APPS[ref.channel];
  if (!(await isSwitchOn(app))) return "switched_off";
  if (!isWithinCartReminderHours(now)) return "outside_hours";
  const [row] = rowsOf(
    await db.execute(sql`
      SELECT (l.id IS NOT NULL AND l.order_id IS NULL) AS open,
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

/** The dispatcher's gate for a queued WhatsApp reminder. */
export async function cartReminderMessageSkip(row: { id: string; seller_id: string | null; store_id: string | null }): Promise<string | null> {
  if (!row.seller_id || !row.store_id) return "no_store";
  const [send] = rowsOf(await db.execute(sql`SELECT id FROM store_cart_reminder_sends WHERE message_id = ${row.id}::uuid`));
  if (!send) return "not_found";
  return cartReminderSkip({ sendId: String(send.id), sellerId: row.seller_id, storeId: row.store_id, channel: "whatsapp" });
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
