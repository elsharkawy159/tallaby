import { daysUntilOffline, type OrderLock } from "@workspace/lib/billing/order-grace";

/** What the account block's Wallet item shows (sidebar and the phone's More sheet). */
export type AccountNavData = {
  /** The store wallet balance, formatted like /wallet ("$12.40"); null when there is no seller row. */
  walletBalance: string | null;
  walletNegative: boolean;
  /** Whole days until every store goes offline, while the seller is in the trial; 0 hides the line. */
  trialDaysLeft: number;
};

export const EMPTY_ACCOUNT_NAV: AccountNavData = { walletBalance: null, walletNegative: false, trialDaysLeft: 0 };

/**
 * The calm "N days left" line under Wallet (owner, 2026-12-13, D3): from day 1
 * for a seller who isn't activated and still has trial days, counted like the
 * orders lock notice (`daysUntilOffline`). Once the stores are offline or the
 * seller is activated, it goes. Pure.
 */
export function trialDaysLeft(lock: OrderLock, at: Date = new Date()): number {
  if (lock.activated || lock.grace === null || lock.storeOffline) return 0;
  return daysUntilOffline(lock.grace, at);
}
