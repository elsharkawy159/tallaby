import type { OrderLock } from "@workspace/lib/billing/order-grace";
import { trialDaysLeft } from "./account-nav.lib";

/**
 * The card at the bottom of the sidebar, for a seller on Free (owner, 2026-12-30):
 * - `topUp`: no first top-up yet. How many orders the smallest top-up covers, and the trial's days
 *   left (0 once the trial is over).
 * - `upgrade`: the paid plans, from 24 hours after the first top-up.
 */
export type SidebarOffer = { kind: "topUp"; orders: number; daysLeft: number } | { kind: "upgrade" };

export const UPGRADE_AFTER_TOP_UP_MS = 24 * 60 * 60 * 1000;

/**
 * Which card to show, if any. Pure. A top-up waiting for review and the first 24 hours after one show
 * none. A seller activated another way (a balance Tallaby added) has no top-up date and sees the plans.
 */
export function sidebarOffer({
  free,
  lock,
  firstTopUpAt,
  upgradeHidden,
  orders,
  at = new Date(),
}: {
  free: boolean;
  lock: OrderLock;
  firstTopUpAt: string | null;
  /** The seller hid the plans card with its X. The top-up card has none. */
  upgradeHidden: boolean;
  /** Orders the smallest top-up pays for. */
  orders: number;
  at?: Date;
}): SidebarOffer | null {
  if (!free) return null;
  if (!lock.activated) return lock.pendingReview ? null : { kind: "topUp", orders, daysLeft: trialDaysLeft(lock, at) };
  if (upgradeHidden) return null;
  if (firstTopUpAt && at.getTime() - new Date(firstTopUpAt).getTime() < UPGRADE_AFTER_TOP_UP_MS) return null;
  return { kind: "upgrade" };
}

/**
 * The plans card can be hidden for 2 weeks with its X (owner, 2026-12-14). A cookie, so the
 * server leaves the card out and it never flashes on load; it expires by itself and the card comes back.
 */
export const UPGRADE_CARD_COOKIE = "tallaby_pro_card_hidden";
export const UPGRADE_CARD_HIDE_SECONDS = 14 * 24 * 60 * 60;

/** Client only: remember the dismissal for 2 weeks. */
export function hideUpgradeCard(): void {
  document.cookie = `${UPGRADE_CARD_COOKIE}=1; Max-Age=${UPGRADE_CARD_HIDE_SECONDS}; Path=/; SameSite=Lax`;
}
