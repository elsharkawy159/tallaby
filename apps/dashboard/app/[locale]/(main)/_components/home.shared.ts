/* Constants shared by the home page server and client code (no server imports here). */

import { addDays, cairoToday, daysBetween, isValidDay } from "@/lib/analytics/cairo-days.lib";

/** The quick periods: the last 7, 30 or 90 days, counting today. */
export const HOME_RANGES = [7, 30, 90] as const;

/**
 * The period the home page reports on, as it sits in the URL (`?range=`): a quick period's day
 * count ("30"), or two Cairo days, both included ("2026-12-01_2026-12-20"). A string so a
 * request's `cache()` can tell two periods apart.
 */
export type HomeRange = string;

/** The period shown when the URL has no valid `?range=`; it is left out of the URL. */
export const DEFAULT_HOME_RANGE: HomeRange = "30";

/** The longest custom period, in days (every query reads the whole span). */
export const MAX_HOME_RANGE_DAYS = 366;

const CUSTOM_RANGE = /^(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/;

/** The token of a custom period, from its first to its last day (both included). */
export function customHomeRange(start: string, end: string): HomeRange {
  return `${start}_${end}`;
}

/**
 * The period the URL asks for. Anything else (an unknown preset, a bad date, a start after the end,
 * a day in the future, more than {@link MAX_HOME_RANGE_DAYS} days) is the default.
 */
export function parseHomeRange(value: string | string[] | undefined, now: Date = new Date()): HomeRange {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return DEFAULT_HOME_RANGE;
  if (/^\d+$/.test(raw) && (HOME_RANGES as readonly number[]).includes(Number(raw))) return String(Number(raw));
  const match = CUSTOM_RANGE.exec(raw);
  if (!match) return DEFAULT_HOME_RANGE;
  const [, start, end] = match as unknown as [string, string, string];
  const valid =
    isValidDay(start) && isValidDay(end) && start <= end && end <= cairoToday(now) && daysBetween(start, end) + 1 <= MAX_HOME_RANGE_DAYS;
  return valid ? raw : DEFAULT_HOME_RANGE;
}

/** What a period covers: Cairo days `start` to `end` (both included), and how many that is. */
export type HomeRangeBounds = { start: string; end: string; days: number; custom: boolean };

/** The days a (parsed) period covers. A quick period ends today. */
export function homeRangeBounds(range: HomeRange, now: Date = new Date()): HomeRangeBounds {
  const match = CUSTOM_RANGE.exec(range);
  if (match) {
    const [, start, end] = match as unknown as [string, string, string];
    return { start, end, days: daysBetween(start, end) + 1, custom: true };
  }
  const days = (HOME_RANGES as readonly number[]).includes(Number(range)) ? Number(range) : Number(DEFAULT_HOME_RANGE);
  const end = cairoToday(now);
  return { start: addDays(end, -(days - 1)), end, days, custom: false };
}

/** The period of the same length right before this one, for the "compared with" figures. */
export function previousHomeRangeBounds(bounds: Pick<HomeRangeBounds, "start" | "days">): { start: string; end: string } {
  return { start: addDays(bounds.start, -bounds.days), end: addDays(bounds.start, -1) };
}

/** Set when the seller hides the setup checklist. */
export const SETUP_DISMISS_COOKIE = "tl-home-setup-dismissed";

/**
 * Which sales the home page reports (PLAN.md P3-04): every store, or one
 * store's storefront orders. With no `?channel=` the home page follows the
 * sidebar's active store (owner, 2026-11-29); `?channel=all` is every store.
 * "marketplace" (tallaby.com orders) is hidden while there is no marketplace,
 * so an old link to it opens the active store.
 */
export type HomeChannel = "all" | "marketplace" | (string & {});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The channel the URL asks for, or null for the default (the active store). */
export function parseHomeChannel(value: string | string[] | undefined): HomeChannel | null {
  const v = Array.isArray(value) ? value[0] : value;
  if (v === "all") return "all";
  return v && UUID.test(v) ? v : null;
}

/**
 * A store channel is kept only when it is one of the seller's own stores;
 * otherwise, and with no channel, the active store (else every store).
 */
export function resolveHomeChannel(channel: HomeChannel | null, sellerStoreIds: string[], activeStoreId: string | null): HomeChannel {
  if (channel === "all") return "all";
  if (channel && sellerStoreIds.includes(channel)) return channel;
  return activeStoreId && sellerStoreIds.includes(activeStoreId) ? activeStoreId : "all";
}
