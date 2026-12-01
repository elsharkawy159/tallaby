import type { OrderLock } from "@workspace/lib/billing/order-grace";

/**
 * When the home's top-up notice shows (ROADMAP.md F-84; owner 2026-11-13,
 * 2026-11-16 and 2026-12-01). Display only: activation is unchanged
 * (`@workspace/lib/billing/order-lock`).
 *
 * It shows for a seller who isn't activated, with the days left before every
 * store goes offline (docs/seller-top-up-rules.md). Orders are no longer hidden
 * (owner, 2026-12-01), so it no longer follows `ordersLocked`. While the trial
 * is still open and no order has arrived, the notice waits until the seller has
 * a published store with at least one product in it, so a new seller first
 * builds the store without a top-up nag. It shows regardless once an order
 * arrived, the trial is over, a top-up is in review or the store is offline.
 * Pure.
 */

/** Not activated, after the USD switch: the trial and its countdown apply. */
function inTrialRules(lock: OrderLock): boolean {
  return !lock.activated && lock.grace !== null;
}

/** Whether the "published store with a product" read is needed at all (skip it for everyone else). */
export function graceNoticeNeedsStoreCheck(lock: OrderLock): boolean {
  const { grace } = lock;
  return (
    !lock.activated &&
    grace !== null &&
    !lock.pendingReview &&
    !lock.storeOffline &&
    grace.endedBy === null &&
    !grace.firstOrderReceived
  );
}

export function showGraceNotice(lock: OrderLock, hasLiveStoreWithProduct: boolean): boolean {
  if (!inTrialRules(lock)) return false;
  return !graceNoticeNeedsStoreCheck(lock) || hasLiveStoreWithProduct;
}
