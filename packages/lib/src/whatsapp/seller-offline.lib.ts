/**
 * The store-offline WhatsApp message to sellers (ROADMAP.md F-138,
 * docs/whatsapp.md "Seller messages"). Pure rules: caps, the Cairo sending
 * hours, the phone choice, "offline for the trial" and the template gate.
 */
import type { OrderLock } from "../billing/order-lock.lib";
import { toWhatsAppPhone } from "./phone.lib";
import type { WhatsAppProvider } from "./events.lib";

export const SELLER_STORE_OFFLINE_EVENT = "seller_store_offline" as const;
export const SELLER_STORE_OFFLINE_TEMPLATE = "tallaby_seller_store_offline" as const;
/** Every seller gets the Arabic message. */
export const SELLER_STORE_OFFLINE_LOCALE = "ar" as const;

/** At most this many messages are queued per run (the cron runs hourly). */
export const SELLER_STORE_OFFLINE_PER_RUN = 10;
/** At most this many per Cairo day, so a backlog drains over days and the number's quality rating stays safe. */
export const SELLER_STORE_OFFLINE_DAILY_CAP = 40;
/** Sent only from 10:00 (inclusive) to 21:00 (exclusive) Cairo time. */
export const SELLER_STORE_OFFLINE_START_HOUR = 10;
export const SELLER_STORE_OFFLINE_END_HOUR = 21;
/** How many candidates one run reads, so sellers skipped for a bad phone never block the rest. */
export const SELLER_STORE_OFFLINE_SCAN_LIMIT = 200;
export const SELLER_STORE_OFFLINE_TIME_ZONE = "Africa/Cairo";

const hourFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: SELLER_STORE_OFFLINE_TIME_ZONE,
  hour: "numeric",
  hourCycle: "h23",
});

/** The hour (0–23) in Cairo at `now`. */
export function cairoHour(now: Date): number {
  const hour = Number(hourFormat.formatToParts(now).find((part) => part.type === "hour")?.value);
  return Number.isInteger(hour) ? hour % 24 : -1;
}

/** Whether `now` is inside the sending hours (Cairo time). */
export function isWithinSellerOfflineHours(now: Date): boolean {
  const hour = cairoHour(now);
  return hour >= SELLER_STORE_OFFLINE_START_HOUR && hour < SELLER_STORE_OFFLINE_END_HOUR;
}

/** How many this run may queue, given how many were queued today (Cairo day). */
export function sellerOfflineRunLimit(queuedToday: number): number {
  const today = Number.isFinite(queuedToday) ? Math.max(0, Math.trunc(queuedToday)) : SELLER_STORE_OFFLINE_DAILY_CAP;
  return Math.max(0, Math.min(SELLER_STORE_OFFLINE_PER_RUN, SELLER_STORE_OFFLINE_DAILY_CAP - today));
}

/**
 * The stores are offline because the trial ended without a top-up: not
 * activated, no manual top-up in review, and every store offline for billing
 * (order-lock.lib.ts `storeOffline`). The same facts isTrialEmailDue reads.
 */
export function isOfflineForTrial(lock: Pick<OrderLock, "activated" | "pendingReview" | "grace" | "storeOffline">): boolean {
  return !lock.activated && !lock.pendingReview && lock.grace !== null && lock.storeOffline;
}

/** The seller's WhatsApp number: the account phone, else the store support phone. Null when neither is valid. */
export function pickSellerWhatsAppPhone(userPhone: string | null | undefined, supportPhone: string | null | undefined): string | null {
  return toWhatsAppPhone(userPhone) ?? toWhatsAppPhone(supportPhone);
}

/**
 * The template's row for the active provider is approved, and on Twilio it
 * has its content SID. Nothing is queued before that: the dispatcher fails a
 * template still pending after 24 h and the message goes once ever, so an
 * early queue would lose it.
 */
export function isSellerOfflineTemplateReady(
  row: { status: string | null; contentSid: string | null } | null | undefined,
  provider: WhatsAppProvider,
): boolean {
  if (row?.status !== "approved") return false;
  return provider !== "twilio" || Boolean(row.contentSid);
}
