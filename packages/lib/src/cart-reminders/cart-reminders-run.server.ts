/**
 * Plans cart reminders (ROADMAP.md F-158). Backend only: the ten-minute job
 * calls `planCartReminders` once per channel, then sends what it returns.
 *
 * A reminder is due when an open checkout lead (0120) has had no news for the
 * delay the seller chose: since the shopper last touched checkout, or since the
 * last reminder. One bounded query finds what is due across the stores with the
 * app; each store is then planned in its own transaction with its install row
 * locked, where the daily and overall limits, the wallet and the lead itself
 * are read again. So two runs at once can neither remind twice nor go over a
 * limit.
 *
 * Seller, store and lead ids come only from this file's own queries. Logs carry
 * counts and error names only, never a phone, an email or a name.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { and, db, eq, sql, whatsappMessages, whatsappTemplates } from "@workspace/db";
import { lockAppUsageRoom } from "../billing/app-billing.server";
import { readOrderLockStrict } from "../billing/order-lock.server";
import { isSwitchOn } from "../stores/platform-switches.server";
import { getTwilioConfig } from "../whatsapp/config.server";
import { CART_REMINDER_EVENT, type WhatsAppLocale } from "../whatsapp/events.lib";
import { formatWhatsAppItems, resolveWhatsAppLocale } from "../whatsapp/order-message.lib";
import { SELLER_STORE_OFFLINE_TIME_ZONE as CAIRO, isSellerOfflineTemplateReady } from "../whatsapp/seller-offline.lib";
import { getWhatsAppSettings } from "../whatsapp/settings.server";
import { WHATSAPP_TEMPLATES, sanitizeTemplateParam } from "../whatsapp/templates.lib";
import { CART_REMINDER_UNCHARGED_DAYS, latestLeadOfCartSql, liveStoreSql, mayRemindSql, recipientSql } from "./cart-reminders-send.server";
import {
  CART_REMINDER_APPS,
  CART_REMINDER_MAX_LATE_HOURS,
  CART_REMINDER_PER_PERSON,
  CART_REMINDER_PER_PERSON_DAYS,
  CART_REMINDER_RUN_LIMIT,
  DEFAULT_CART_REMINDER_SETTINGS as DEFAULTS,
  cartReminderDedupeKey,
  cartReminderRoom,
  isWithinCartReminderHours,
  type CartReminderChannel,
} from "./cart-reminders.lib";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
const rowsOf = (result: unknown) => [...(result as Iterable<Record<string, unknown>>)];
const TEMPLATE = WHATSAPP_TEMPLATES.tallaby_cart_reminder;

/** Midnight in Cairo, as an instant. */
const cairoToday = sql`(date_trunc('day', now() AT TIME ZONE ${CAIRO}::text) AT TIME ZONE ${CAIRO}::text)`;

/**
 * Reminders that count towards the limits: all but the ones that never went out.
 * `s` is `store_cart_reminder_sends`, `m` its message (none for an email).
 */
export const countedReminderSql = sql`coalesce(m.status, s.status, 'sent') NOT IN ('failed', 'skipped')`;

export type CartReminderRunResult =
  | { status: "switched_off" | "outside_hours" | "migration_missing" | "whatsapp_off" | "no_reminder_number" | "template_not_approved" | "error" }
  | { status: "done"; due: number; planned: number; stores: number; offline: number; failed: number; ids: string[] };

/** 0221 is not applied: its table is missing, or the message check doesn't know the event. */
function isMigrationMissing(error: unknown): boolean {
  const e = error as { code?: unknown; cause?: { code?: unknown } } | null;
  const code = e?.cause?.code ?? e?.code;
  return code === "42P01" || code === "42703" || code === "23514";
}

/** The languages the reminder template can go out in on Twilio. */
export async function approvedCartReminderLocales(): Promise<Set<WhatsAppLocale>> {
  const rows = await db
    .select({ language: whatsappTemplates.language, status: whatsappTemplates.status, contentSid: whatsappTemplates.contentSid })
    .from(whatsappTemplates)
    .where(and(eq(whatsappTemplates.provider, "twilio"), eq(whatsappTemplates.name, TEMPLATE.name)));
  return new Set(rows.filter((row) => isSellerOfflineTemplateReady(row, "twilio")).map((row) => row.language as WhatsAppLocale));
}

/** What WhatsApp reminders need: WhatsApp on, sent through Twilio, the reminder number, and an approved template. */
export async function cartReminderWhatsAppReadiness(): Promise<
  { ready: true; locales: Set<WhatsAppLocale> } | { ready: false; reason: "whatsapp_off" | "no_reminder_number" | "template_not_approved" }
> {
  const settings = await getWhatsAppSettings();
  if (!settings?.enabled || settings.provider !== "twilio") return { ready: false, reason: "whatsapp_off" };
  if (!getTwilioConfig()?.reminderFrom) return { ready: false, reason: "no_reminder_number" };
  const locales = await approvedCartReminderLocales();
  return locales.size > 0 ? { ready: true, locales } : { ready: false, reason: "template_not_approved" };
}

type DueLead = {
  leadId: string;
  storeId: string;
  sellerId: string;
  storeName: string;
  locale: WhatsAppLocale;
  attempt: number;
  recipient: string;
  fullName: string;
  items: unknown;
};

/** How often a run looks again after a full page of due leads. */
const MAX_PAGES = 20;

/**
 * Every lead due a reminder now, longest waiting first: at most the store's room
 * left today, and `limit` in all. `seen` stores are left out.
 */
async function loadDueCartReminders(channel: CartReminderChannel, limit: number, seen: readonly string[]): Promise<DueLead[]> {
  const unseen = seen.length > 0 ? sql`AND i.store_id NOT IN (${sql.join(seen.map((id) => sql`${id}::uuid`), sql`, `)})` : sql``;
  const rows = rowsOf(
    await db.execute(sql`
      WITH apps AS (
        SELECT i.store_id, i.seller_id, i.installed_at, st.name AS store_name, st.default_locale,
               coalesce(cs.delay_hours, ${DEFAULTS.delayHours}::int) AS delay_hours,
               coalesce(cs.max_per_cart, ${DEFAULTS.maxPerCart}::int) AS max_per_cart,
               coalesce(cs.daily_limit, ${DEFAULTS.dailyLimit}::int) AS daily_limit,
               cs.total_limit
          FROM store_app_installs i
          JOIN stores st ON st.id = i.store_id AND st.seller_id = i.seller_id AND ${liveStoreSql}
          LEFT JOIN store_cart_reminder_settings cs
            ON cs.store_id = i.store_id AND cs.seller_id = i.seller_id AND cs.channel = ${channel}
         WHERE i.app_key = ${CART_REMINDER_APPS[channel]} AND i.uninstalled_at IS NULL ${unseen}
      ), counted AS (
        SELECT a.*, c.today, c.total
          FROM apps a
          CROSS JOIN LATERAL (
            SELECT count(*) FILTER (WHERE s.created_at >= ${cairoToday})::int AS today, count(*)::int AS total
              FROM store_cart_reminder_sends s
              LEFT JOIN whatsapp_messages m ON m.id = s.message_id
             WHERE s.store_id = a.store_id AND s.channel = ${channel} AND ${countedReminderSql}
          ) c
      )
      SELECT a.store_id, a.seller_id, a.store_name, a.default_locale, x.*
        FROM counted a
        CROSS JOIN LATERAL (
          SELECT l.id AS lead_id, l.full_name, l.items, n.lead_attempts, d.due, ${recipientSql(channel)} AS recipient
            FROM store_checkout_leads l
            CROSS JOIN LATERAL (
              -- The limit is per cart, also when the shopper changed their phone; attempts are numbered per lead.
              SELECT count(*)::int AS attempts, count(*) FILTER (WHERE s.lead_id = l.id)::int AS lead_attempts, max(s.created_at) AS last_at
                FROM store_cart_reminder_sends s
               WHERE s.channel = ${channel}
                 AND s.lead_id IN (SELECT l.id UNION ALL SELECT c.id FROM store_checkout_leads c WHERE c.cart_id = l.cart_id AND c.store_id = l.store_id)
            ) n
            CROSS JOIN LATERAL (
              SELECT greatest(l.updated_at, n.last_at) + make_interval(hours => a.delay_hours) AS due
            ) d
           WHERE l.store_id = a.store_id AND l.seller_id = a.seller_id AND l.order_id IS NULL
             -- Carts left before the app was added are never reminded.
             AND l.updated_at >= a.installed_at
             AND n.attempts < a.max_per_cart
             AND d.due <= now() AND d.due > now() - make_interval(hours => ${CART_REMINDER_MAX_LATE_HOURS}::int)
             AND ${latestLeadOfCartSql}
             AND ${mayRemindSql(channel)}
             AND (SELECT count(*)
                    FROM store_cart_reminder_sends s
                    LEFT JOIN whatsapp_messages m ON m.id = s.message_id
                   WHERE s.store_id = l.store_id AND s.channel = ${channel} AND s.recipient = ${recipientSql(channel)}
                     AND s.created_at > now() - make_interval(days => ${CART_REMINDER_PER_PERSON_DAYS}::int)
                     AND ${countedReminderSql}) < ${CART_REMINDER_PER_PERSON}::int
           ORDER BY d.due
           LIMIT greatest(least(a.daily_limit - a.today, coalesce(a.total_limit - a.total, a.daily_limit)), 0)
        ) x
       ORDER BY x.due
       LIMIT ${limit}::int
    `),
  );
  return rows.map((row) => ({
    leadId: String(row.lead_id),
    storeId: String(row.store_id),
    sellerId: String(row.seller_id),
    storeName: String(row.store_name ?? ""),
    locale: resolveWhatsAppLocale(null, row.default_locale),
    attempt: Number(row.lead_attempts) + 1,
    recipient: String(row.recipient),
    fullName: String(row.full_name ?? ""),
    items: row.items,
  }));
}

/** The lead's cart as the message's one line of products. */
function itemsLine(items: unknown, locale: WhatsAppLocale): string {
  const lines = (Array.isArray(items) ? items : []) as { title?: unknown; quantity?: unknown }[];
  return formatWhatsAppItems(
    lines.map((item) => ({
      productName: typeof item?.title === "string" ? item.title : null,
      variantName: null,
      quantity: typeof item?.quantity === "number" ? item.quantity : null,
    })),
    locale,
  );
}

/** How many reminders the store may still send, read with its install row locked. Null: the app was removed. */
async function storeRoom(tx: Tx, channel: CartReminderChannel, store: { storeId: string; sellerId: string }, now: Date): Promise<number | null> {
  const payable = await lockAppUsageRoom(tx, { ...store, appKey: CART_REMINDER_APPS[channel] }, now);
  if (!payable) return payable;
  const [row] = rowsOf(
    await tx.execute(sql`
      SELECT coalesce(max(cs.daily_limit), ${DEFAULTS.dailyLimit}::int) AS daily_limit, max(cs.total_limit) AS total_limit,
             c.today, c.total, c.uncharged
        FROM (
          SELECT count(*) FILTER (WHERE s.channel = ${channel} AND ${countedReminderSql} AND s.created_at >= ${cairoToday})::int AS today,
                 count(*) FILTER (WHERE s.channel = ${channel} AND ${countedReminderSql})::int AS total,
                 -- Of both apps: they share the wallet and the price.
                 count(*) FILTER (WHERE s.created_at > now() - make_interval(days => ${CART_REMINDER_UNCHARGED_DAYS}::int)
                                    AND coalesce(m.status, s.status) IN ('queued', 'sending', 'sent', 'unknown', 'pending')
                                    -- A sent email is already charged; a sent WhatsApp message is not until it arrives.
                                    AND NOT (s.channel = 'email' AND s.status = 'sent'))::int AS uncharged
            FROM store_cart_reminder_sends s
            LEFT JOIN whatsapp_messages m ON m.id = s.message_id
           WHERE s.store_id = ${store.storeId}::uuid
        ) c
        LEFT JOIN store_cart_reminder_settings cs
          ON cs.store_id = ${store.storeId}::uuid AND cs.seller_id = ${store.sellerId}::uuid AND cs.channel = ${channel}
       GROUP BY c.today, c.total, c.uncharged
    `),
  );
  if (!row) return 0;
  return cartReminderRoom({
    settings: { dailyLimit: Number(row.daily_limit), totalLimit: row.total_limit === null ? null : Number(row.total_limit) },
    sentToday: Number(row.today),
    sentTotal: Number(row.total),
    payable: payable - Number(row.uncharged),
  });
}

/** Plans one store's due reminders, at most `limit`. Returns what to send: message ids for WhatsApp, reminder ids for email. */
async function planStore(channel: CartReminderChannel, leads: DueLead[], limit: number, now: Date): Promise<string[]> {
  const { storeId, sellerId } = leads[0]!;
  return db.transaction(async (tx) => {
    const room = Math.min((await storeRoom(tx, channel, { storeId, sellerId }, now)) ?? 0, limit);
    const ids: string[] = [];
    if (room <= 0) return ids;
    const reminded = new Set<string>();
    for (const lead of leads) {
      if (ids.length >= room) break;
      // Two leads can share an email: the second waits for the next run, where the per-person cap sees the first.
      if (reminded.has(lead.recipient)) continue;
      const sendId = randomUUID();
      const email = channel === "email";
      const inserted = rowsOf(
        await tx.execute(sql`
          INSERT INTO store_cart_reminder_sends (id, store_id, seller_id, channel, lead_id, attempt, recipient, locale, status, unsubscribe_token)
          SELECT ${sendId}::uuid, l.store_id, l.seller_id, ${channel}, l.id, ${lead.attempt}::int, ${lead.recipient}, ${lead.locale},
                 ${email ? "pending" : null}::text, ${email ? randomBytes(24).toString("hex") : null}::text
            FROM store_checkout_leads l
           WHERE l.id = ${lead.leadId}::uuid AND l.store_id = ${storeId}::uuid AND l.seller_id = ${sellerId}::uuid AND l.order_id IS NULL
          ON CONFLICT (lead_id, channel, attempt) DO NOTHING
          RETURNING id
        `),
      );
      if (inserted.length === 0) continue;
      reminded.add(lead.recipient);
      if (email) {
        ids.push(sendId);
        continue;
      }
      const [message] = await tx
        .insert(whatsappMessages)
        .values({
          sellerId,
          storeId,
          orderId: null,
          event: CART_REMINDER_EVENT,
          dedupeKey: cartReminderDedupeKey(sendId),
          toPhone: lead.recipient,
          locale: lead.locale,
          kind: "template",
          templateName: TEMPLATE.name,
          templateLanguage: lead.locale,
          payload: {
            sendId,
            params: {
              customer_name: sanitizeTemplateParam("customer_name", lead.fullName),
              store_name: sanitizeTemplateParam("store_name", lead.storeName),
              items: sanitizeTemplateParam("items", itemsLine(lead.items, lead.locale)),
            },
          },
          priceUsdCents: 0,
          provider: "twilio",
        })
        .returning({ id: whatsappMessages.id });
      await tx.execute(sql`UPDATE store_cart_reminder_sends SET message_id = ${message!.id}::uuid WHERE id = ${sendId}::uuid`);
      ids.push(message!.id);
    }
    return ids;
  });
}

/** One bounded run of a channel. Never throws. */
export async function planCartReminders(channel: CartReminderChannel, { now = new Date() }: { now?: Date } = {}): Promise<CartReminderRunResult> {
  try {
    if (!(await isSwitchOn(CART_REMINDER_APPS[channel]))) return { status: "switched_off" };
    if (!isWithinCartReminderHours(now)) return { status: "outside_hours" };
    let locales: Set<WhatsAppLocale> | null = null;
    if (channel === "whatsapp") {
      const readiness = await cartReminderWhatsAppReadiness();
      if (!readiness.ready) return { status: readiness.reason };
      locales = readiness.locales;
    }

    const result = { status: "done" as const, due: 0, planned: 0, stores: 0, offline: 0, failed: 0, ids: [] as string[] };
    const offline = new Map<string, boolean>();
    const seen = new Set<string>();
    // A store that can't send (empty wallet, offline, no approved template) must not hold back the
    // others, so after a full page the run looks again without the stores it has been through.
    for (let page = 0; page < MAX_PAGES && result.ids.length < CART_REMINDER_RUN_LIMIT; page++) {
      const due = await loadDueCartReminders(channel, CART_REMINDER_RUN_LIMIT, [...seen]);
      const byStore = new Map<string, DueLead[]>();
      for (const lead of due) byStore.set(lead.storeId, [...(byStore.get(lead.storeId) ?? []), lead]);
      for (const [storeId, leads] of byStore) {
        seen.add(storeId);
        // One store has one language, so all its leads have an approved template or none has.
        const { sellerId, locale } = leads[0]!;
        if (locales && !locales.has(locale)) continue;
        result.due += leads.length;
        try {
          // A store that is offline for billing shows no cart to come back to.
          if (!offline.has(sellerId)) offline.set(sellerId, (await readOrderLockStrict(sellerId)).storeOffline);
          if (offline.get(sellerId)) {
            result.offline += 1;
            continue;
          }
          const ids = await planStore(channel, leads, CART_REMINDER_RUN_LIMIT - result.ids.length, now);
          if (ids.length > 0) result.stores += 1;
          result.ids.push(...ids);
        } catch (error) {
          if (isMigrationMissing(error)) return { status: "migration_missing" };
          result.failed += 1;
          console.error("[cart-reminders] store failed", storeId, (error as Error)?.name);
        }
      }
      if (due.length < CART_REMINDER_RUN_LIMIT) break;
    }
    result.planned = result.ids.length;
    return result;
  } catch (error) {
    if (isMigrationMissing(error)) return { status: "migration_missing" };
    console.error("[cart-reminders] run failed", channel, (error as Error)?.name);
    return { status: "error" };
  }
}

/** Emails planned but not sent yet: this run's, and any a stopped run left behind. The send itself never repeats. */
export async function listPendingCartReminderEmails(limit: number = CART_REMINDER_RUN_LIMIT): Promise<string[]> {
  const rows = rowsOf(
    await db.execute(sql`
      SELECT id FROM store_cart_reminder_sends
       WHERE channel = 'email' AND status = 'pending'
         AND created_at > now() - make_interval(hours => ${CART_REMINDER_MAX_LATE_HOURS}::int)
       ORDER BY created_at LIMIT ${limit}::int
    `),
  );
  return rows.map((row) => String(row.id));
}

/** Gives up on emails that waited a day (a long stop, or the app switched off): `listPendingCartReminderEmails` no longer takes them. */
export async function dropLateCartReminderEmails(): Promise<number> {
  try {
    const rows = rowsOf(
      await db.execute(sql`
        UPDATE store_cart_reminder_sends SET status = 'failed'
         WHERE channel = 'email' AND status = 'pending'
           AND created_at <= now() - make_interval(hours => ${CART_REMINDER_MAX_LATE_HOURS}::int)
        RETURNING id
      `),
    );
    return rows.length;
  } catch (error) {
    if (!isMigrationMissing(error)) console.error("[cart-reminders] late emails failed", (error as Error)?.name);
    return 0;
  }
}

/**
 * Writes the order on the reminders of a cart that was ordered after them.
 * Runs every time, also at night and with the apps switched off: the lead is
 * deleted after 30 days, and its order with it.
 */
export async function recordCartReminderOrders(): Promise<number> {
  try {
    const rows = rowsOf(
      await db.execute(sql`
        UPDATE store_cart_reminder_sends s
           SET order_id = l.order_id
          FROM store_checkout_leads l
         WHERE l.id = s.lead_id AND s.order_id IS NULL
           AND l.order_id IS NOT NULL AND l.converted_at > s.created_at
        RETURNING s.id
      `),
    );
    return rows.length;
  } catch (error) {
    if (!isMigrationMissing(error)) console.error("[cart-reminders] orders failed", (error as Error)?.name);
    return 0;
  }
}
