import { AI_CREDITS_WEEKLY_NOT_ACTIVATED, getPlanLimits, type PlanId } from "../plans";

/** Which monthly allowance applies now, and the key that loads it once per period. */
export function aiCreditAllowance(input: {
  /** The plan that applies now (`effectivePlanId`). A paid plan gets its own allowance and ignores the lock. */
  plan: PlanId;
  planExpiresAt: string | null;
  /** Not activated: `!getOrderLock().activated`, never the grace window (F-84); always false before the USD switch. */
  locked: boolean;
  /**
   * Not activated and the trial's days are over (`trialDaysOver` of the order lock):
   * AI stops, 0 requests, until the seller is activated (owner, 2026-11-17;
   * docs/seller-top-up-rules.md §4). Only read while `locked`.
   */
  trialOver?: boolean;
  month: string;
}): { plan: PlanId; allowance: number; period: string; notActivated: boolean; stopped: boolean } {
  if (input.plan !== "free") {
    return { plan: input.plan, allowance: getPlanLimits(input.plan).aiCreditsWeekly, period: `${input.plan}:${input.planExpiresAt ?? "open"}`, notActivated: false, stopped: false };
  }
  if (input.locked && input.trialOver) {
    return { plan: "free", allowance: 0, period: `free-ended:${input.month}`, notActivated: true, stopped: true };
  }
  return input.locked
    ? { plan: "free", allowance: AI_CREDITS_WEEKLY_NOT_ACTIVATED, period: `free-locked:${input.month}`, notActivated: true, stopped: false }
    : { plan: "free", allowance: getPlanLimits("free").aiCreditsWeekly, period: `free:${input.month}`, notActivated: false, stopped: false };
}

/** `locked`: a not-activated key, in the trial (`free-locked`) or after it (`free-ended`, allowance 0). */
const freePeriod = (period: string | null) => {
  const match = period?.match(/^free(-locked|-ended)?:(.+)$/);
  return match ? { locked: Boolean(match[1]), month: match[2]! } : null;
};

/**
 * Monthly credits after moving to a new period key. No carry-over: a new month, a
 * first load or a move from Pro gets the full allowance. Activation is for good
 * (F-68), so a seller normally only moves up. The period can still flip because
 * getOrderLock fails open: a failed check reads as activated, and the next good one as
 * locked. Inside one month:
 * - going locked keeps at most the locked allowance, so nobody gains by it; when the
 *   trial's days end the allowance is 0, so nothing is kept. The same cap applies inside
 *   a locked period whose allowance was lowered after it loaded (20 to 5, 2026-12-02);
 * - activating loads the full Free allowance the first time;
 * - activating again can't refill: it gives back only what the month's Free allowance
 *   still has after what was used since it first loaded.
 */
export function nextMonthlyCredits(input: {
  previousPeriod: string | null;
  remaining: number;
  nextPeriod: string;
  allowance: number;
  /** Monthly credits used since `nextPeriod` first loaded; null if it never has. */
  usedSinceGrant: number | null;
}): number {
  const before = freePeriod(input.previousPeriod);
  const after = freePeriod(input.nextPeriod);
  if (!before || !after || before.month !== after.month) return input.allowance;
  if (after.locked) return Math.min(input.remaining, input.allowance);
  if (input.usedSinceGrant === null) return input.allowance;
  return Math.max(input.remaining, Math.min(input.allowance, input.allowance - input.usedSinceGrant));
}
