/* Constants shared by the home page server and client code (no server imports here). */

/** Periods the home page can report on. */
export const HOME_RANGES = [7, 30, 90] as const;
export type HomeRange = (typeof HOME_RANGES)[number];

/** The period shown when the URL has no valid `?range=`; it is left out of the URL. */
export const DEFAULT_HOME_RANGE: HomeRange = 30;

export function parseHomeRange(value: string | string[] | undefined): HomeRange {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return (HOME_RANGES as readonly number[]).includes(n) ? (n as HomeRange) : DEFAULT_HOME_RANGE;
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
