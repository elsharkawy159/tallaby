/**
 * The store-offline WhatsApp message to sellers (ROADMAP.md F-138,
 * docs/whatsapp.md "Seller messages"). Backend only. One bounded run per
 * hourly cron call: it queues at most SELLER_STORE_OFFLINE_PER_RUN messages,
 * SELLER_STORE_OFFLINE_DAILY_CAP per Cairo day, between 10:00 and 21:00 Cairo,
 * to sellers whose stores are offline because their trial ended without a
 * top-up. Each seller gets it once, ever (dedupe key
 * `seller:<sellerId>:store_offline`). The same run drains any backlog: it is
 * not limited to sellers who went offline recently.
 *
 * Nothing is queued unless WhatsApp is on, the active provider has its env,
 * migration 0205 is applied, and the template is approved on that provider.
 * Rows have no store and no order, so no seller's store history ever shows
 * them. Seller ids come only from this file's own queries. Logs carry counts
 * and error names only, never phones or names.
 */
import { and, db, eq, inArray, sql, whatsappContacts, whatsappMessages, whatsappTemplates } from "@workspace/db";
import { readOrderLockStrict, trialEndSql } from "../billing/order-lock.server";
import { accountFilters, activated, manualTopUpInReview } from "../emails/seller-insights.server";
import { anyWhatsAppProviderConfigured, isWhatsAppProviderConfigured } from "./config.server";
import { sellerStoreOfflineDedupeKey, type WhatsAppProvider } from "./events.lib";
import { isWhatsAppOptedOut } from "./order-message.lib";
import {
  SELLER_STORE_OFFLINE_EVENT,
  SELLER_STORE_OFFLINE_LOCALE,
  SELLER_STORE_OFFLINE_SCAN_LIMIT,
  SELLER_STORE_OFFLINE_TEMPLATE,
  SELLER_STORE_OFFLINE_TIME_ZONE,
  isOfflineForTrial,
  isSellerOfflineTemplateReady,
  isWithinSellerOfflineHours,
  pickSellerWhatsAppPhone,
  sellerOfflineRunLimit,
} from "./seller-offline.lib";
import { getWhatsAppSettings } from "./settings.server";
import { WHATSAPP_TEMPLATES, sanitizeTemplateParam } from "./templates.lib";

const rowsOf = (result: unknown) => [...(result as Iterable<Record<string, unknown>>)];
const toInt = (value: unknown) => {
  const n = Number(value ?? 0);
  return Number.isSafeInteger(n) ? n : 0;
};

/** Postgres check_violation: the database doesn't accept the event yet (0205 missing). */
function isCheckViolation(error: unknown): boolean {
  const e = error as { code?: unknown; cause?: { code?: unknown } } | null;
  return e?.code === "23514" || e?.cause?.code === "23514";
}

/** Whether migration 0205 is applied: both whatsapp_messages checks know the seller event. */
export async function isSellerOfflineEventAccepted(): Promise<boolean> {
  const [row] = rowsOf(
    await db.execute(sql`
      SELECT count(*) FILTER (WHERE pg_get_constraintdef(c.oid) LIKE '%seller_store_offline%')::int AS n
        FROM pg_constraint c
       WHERE c.conrelid = to_regclass('public.whatsapp_messages')
         AND c.conname IN ('whatsapp_messages_event_check', 'whatsapp_messages_order_event_check')
    `),
  );
  return toInt(row?.n) === 2;
}

/** The template's row for the provider and Arabic is approved (with its content SID on Twilio). */
export async function isSellerOfflineTemplateApproved(provider: WhatsAppProvider): Promise<boolean> {
  const [row] = await db
    .select({ status: whatsappTemplates.status, contentSid: whatsappTemplates.contentSid })
    .from(whatsappTemplates)
    .where(
      and(
        eq(whatsappTemplates.provider, provider),
        eq(whatsappTemplates.name, SELLER_STORE_OFFLINE_TEMPLATE),
        eq(whatsappTemplates.language, SELLER_STORE_OFFLINE_LOCALE),
      ),
    )
    .limit(1);
  return isSellerOfflineTemplateReady(row ?? null, provider);
}

/** Messages of this event created since midnight Cairo, whatever their status (the daily cap). */
export async function countSellerOfflineToday(): Promise<number> {
  const today = sql`(date_trunc('day', now() AT TIME ZONE ${SELLER_STORE_OFFLINE_TIME_ZONE}::text) AT TIME ZONE ${SELLER_STORE_OFFLINE_TIME_ZONE}::text)`;
  const [row] = rowsOf(
    await db.execute(sql`
      SELECT count(*)::int AS n FROM whatsapp_messages
       WHERE event = ${SELLER_STORE_OFFLINE_EVENT}::text AND created_at >= ${today}
    `),
  );
  return toInt(row?.n);
}

export type SellerOfflineCandidate = {
  sellerId: string;
  userPhone: string | null;
  supportPhone: string | null;
  /** The primary, else oldest, published store with an active product. */
  storeName: string;
};

/**
 * Sellers who may be due the message, best first, at most `limit`. The SQL
 * narrows to real sellers (the trial emails' account rules) who aren't
 * activated, have no manual top-up in review, whose trial ended, who never got
 * this message, and who have a published store (not one they unpublished)
 * with an active product in it. The caller confirms each one with
 * readOrderLockStrict. Sellers with a real order go first, then whoever went
 * offline most recently.
 */
export async function loadSellerOfflineCandidates(limit: number): Promise<SellerOfflineCandidate[]> {
  if (limit <= 0) return [];
  const rows = rowsOf(
    await db.execute(sql`
      WITH base AS (
        SELECT s.id, u.phone AS user_phone, s.support_phone,
               ${trialEndSql(sql`s.created_at`)} AS offline_at
          FROM sellers s
          JOIN users u ON u.id = s.id
          JOIN auth.users au ON au.id = s.id
         WHERE ${accountFilters}
           AND NOT ${activated}
           AND NOT ${manualTopUpInReview}
           AND NOT EXISTS (SELECT 1 FROM whatsapp_messages wm
                            WHERE wm.dedupe_key = 'seller:' || s.id::text || ':store_offline')
      )
      SELECT b.id AS seller_id, b.user_phone, b.support_phone, ls.name AS store_name
        FROM base b
        CROSS JOIN LATERAL (
          SELECT st.name FROM stores st
           WHERE st.seller_id = b.id AND st.deleted_at IS NULL AND st.site_status = 'published'
             AND EXISTS (SELECT 1 FROM products p
                          WHERE p.store_id = st.id AND p.seller_id = b.id
                            AND p.status = 'active' AND p.deleted_at IS NULL)
           ORDER BY st.is_primary DESC, st.created_at, st.id
           LIMIT 1
        ) ls
       WHERE b.offline_at <= now()
       ORDER BY EXISTS (SELECT 1 FROM order_items oi JOIN orders o ON o.id = oi.order_id
                         WHERE oi.seller_id = b.id AND o.is_test = false) DESC,
                b.offline_at DESC, b.id
       LIMIT ${limit}::int
    `),
  );
  const text = (value: unknown) => (value == null ? null : String(value));
  return rows.map((row) => ({
    sellerId: String(row.seller_id),
    userPhone: text(row.user_phone),
    supportPhone: text(row.support_phone),
    storeName: String(row.store_name ?? ""),
  }));
}

export type SellerOfflineSkips = { invalidPhone: number; optedOut: number; lockUnreadable: number; notOffline: number; duplicate: number };

export type SellerOfflineRunResult =
  | {
      status: "not_configured" | "outside_hours" | "disabled" | "migration_missing" | "template_not_approved" | "daily_cap" | "error";
    }
  | {
      status: "done";
      candidates: number;
      queued: number;
      skipped: SellerOfflineSkips;
      /** The new message ids, for the immediate dispatch. Never logged with anything else. */
      ids: string[];
    };

/** Reads phones' opt-out state in one query. */
async function optedOutPhones(phones: string[]): Promise<Set<string>> {
  if (phones.length === 0) return new Set();
  const rows = await db
    .select({ phone: whatsappContacts.phone, optedInAt: whatsappContacts.optedInAt, optedOutAt: whatsappContacts.optedOutAt })
    .from(whatsappContacts)
    .where(inArray(whatsappContacts.phone, phones));
  return new Set(rows.filter((row) => isWhatsAppOptedOut(row)).map((row) => row.phone));
}

/** One bounded run. Never throws. */
export async function runSellerStoreOfflineWhatsApp({ now = new Date() }: { now?: Date } = {}): Promise<SellerOfflineRunResult> {
  if (!anyWhatsAppProviderConfigured()) return { status: "not_configured" };
  if (!isWithinSellerOfflineHours(now)) return { status: "outside_hours" };
  try {
    const settings = await getWhatsAppSettings();
    if (!settings?.enabled) return { status: "disabled" };
    const provider = settings.provider;
    if (!isWhatsAppProviderConfigured(provider)) return { status: "not_configured" };
    if (!(await isSellerOfflineEventAccepted())) return { status: "migration_missing" };
    if (!(await isSellerOfflineTemplateApproved(provider))) return { status: "template_not_approved" };
    const limit = sellerOfflineRunLimit(await countSellerOfflineToday());
    if (limit <= 0) return { status: "daily_cap" };

    const candidates = await loadSellerOfflineCandidates(SELLER_STORE_OFFLINE_SCAN_LIMIT);
    const withPhone = candidates.map((candidate) => ({ candidate, phone: pickSellerWhatsAppPhone(candidate.userPhone, candidate.supportPhone) }));
    const optedOut = await optedOutPhones([...new Set(withPhone.flatMap((c) => (c.phone ? [c.phone] : [])))]);
    const skipped: SellerOfflineSkips = { invalidPhone: 0, optedOut: 0, lockUnreadable: 0, notOffline: 0, duplicate: 0 };
    const ids: string[] = [];
    const template = WHATSAPP_TEMPLATES.tallaby_seller_store_offline;

    for (const { candidate, phone } of withPhone) {
      if (ids.length >= limit) break;
      if (!phone) {
        skipped.invalidPhone += 1;
        continue;
      }
      if (optedOut.has(phone)) {
        skipped.optedOut += 1;
        continue;
      }
      let offline: boolean;
      try {
        offline = isOfflineForTrial(await readOrderLockStrict(candidate.sellerId));
      } catch {
        // Never guess: this seller waits for the next run.
        skipped.lockUnreadable += 1;
        continue;
      }
      if (!offline) {
        skipped.notOffline += 1;
        continue;
      }
      try {
        const [row] = await db
          .insert(whatsappMessages)
          .values({
            sellerId: candidate.sellerId,
            storeId: null,
            orderId: null,
            event: SELLER_STORE_OFFLINE_EVENT,
            dedupeKey: sellerStoreOfflineDedupeKey(candidate.sellerId),
            toPhone: phone,
            locale: SELLER_STORE_OFFLINE_LOCALE,
            kind: "template",
            templateName: template.name,
            templateLanguage: SELLER_STORE_OFFLINE_LOCALE,
            payload: { params: { store_name: sanitizeTemplateParam("store_name", candidate.storeName) } },
            priceUsdCents: 0,
            provider,
          })
          .onConflictDoNothing({ target: whatsappMessages.dedupeKey })
          .returning({ id: whatsappMessages.id });
        if (row) ids.push(row.id);
        else skipped.duplicate += 1;
      } catch (error) {
        if (isCheckViolation(error)) return { status: "migration_missing" };
        throw error;
      }
    }
    return { status: "done", candidates: candidates.length, queued: ids.length, skipped, ids };
  } catch (error) {
    console.error("[whatsapp] seller store-offline run failed", (error as Error)?.name);
    return { status: "error" };
  }
}

/**
 * The send-time gates of a seller row (dispatch.server.ts). Null = send.
 * The phone opted out, or the seller is activated or no longer offline for
 * the trial, → skipped. A lock that can't be read → skipped
 * (`lock_unreadable`): a seller row has no retry, and guessing could message
 * an activated seller.
 */
export async function sellerOfflineSendTimeSkip(row: { seller_id: string | null; to_phone: string }): Promise<string | null> {
  if (!row.seller_id) return "no_seller";
  const [contact] = await db
    .select({ optedInAt: whatsappContacts.optedInAt, optedOutAt: whatsappContacts.optedOutAt })
    .from(whatsappContacts)
    .where(eq(whatsappContacts.phone, row.to_phone))
    .limit(1);
  if (isWhatsAppOptedOut(contact ?? null)) return "opted_out";
  try {
    if (!isOfflineForTrial(await readOrderLockStrict(row.seller_id))) return "seller_not_offline";
  } catch {
    return "lock_unreadable";
  }
  return null;
}
