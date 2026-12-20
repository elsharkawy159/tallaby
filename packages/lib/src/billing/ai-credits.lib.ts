import { AI_CREDITS_WEEKLY_NOT_ACTIVATED, getPlanLimits, type PlanId } from "../plans";

/**
 * Which weekly allowance applies now, and the key that loads it once per period. Every
 * plan resets weekly (Saturday 00:00 Cairo, `cairoWeekKey`), Growth and Pro included,
 * not on the renewal date: the key is `<plan>:<week>`, so a plan change mid-week
 * starts a new period for the new plan (`nextWeeklyCredits` keeps it from refilling).
 */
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
  /** `cairoWeekKey()`. */
  week: string;
}): { plan: PlanId; allowance: number; period: string; notActivated: boolean; stopped: boolean } {
  if (input.plan !== "free") {
    return { plan: input.plan, allowance: getPlanLimits(input.plan).aiCreditsWeekly, period: `${input.plan}:${input.week}`, notActivated: false, stopped: false };
  }
  if (input.locked && input.trialOver) {
    return { plan: "free", allowance: 0, period: `free-ended:${input.week}`, notActivated: true, stopped: true };
  }
  return input.locked
    ? { plan: "free", allowance: AI_CREDITS_WEEKLY_NOT_ACTIVATED, period: `free-locked:${input.week}`, notActivated: true, stopped: false }
    : { plan: "free", allowance: getPlanLimits("free").aiCreditsWeekly, period: `free:${input.week}`, notActivated: false, stopped: false };
}

/**
 * Splits a period key. `locked`: a not-activated key, in the trial (`free-locked`) or
 * after it (`free-ended`, allowance 0). `when` is the week ("w2026-12-19") or, for a
 * key from before the weekly switch, the month ("2026-12") or the paid plan's renewal
 * date: those never equal a week, so the first weekly key loads the allowance once.
 */
const parsePeriod = (period: string | null) => {
  const match = period?.match(/^([a-z]+?)(-locked|-ended)?:(.+)$/);
  return match ? { plan: match[1]!, locked: Boolean(match[2]), when: match[3]! } : null;
};

/**
 * Weekly credits after moving to a new period key. No carry-over: a new week, a first
 * load, or the first weekly key after the old monthly ones gets exactly the allowance
 * (never added to what was left). Inside one week the key can still change: activation
 * (for good, F-68), a lock check that failed open and recovered, or a plan change.
 * - going locked keeps at most the locked allowance, so nobody gains by it; when the
 *   trial's days end the allowance is 0, so nothing is kept. The same cap applies inside
 *   a locked period whose allowance was lowered after it loaded;
 * - a key loaded for the first time this week gets its full allowance, in place of what
 *   was left of the old one (Free to Growth: 150, not 150 plus Free's leftover);
 * - a key that already loaded this week can't refill: it gives back only what its
 *   allowance still has after what was used since it first loaded, never more than the
 *   allowance (so a smaller plan never keeps a bigger plan's leftover).
 */
export function nextWeeklyCredits(input: {
  previousPeriod: string | null;
  remaining: number;
  nextPeriod: string;
  allowance: number;
  /** Credits used since `nextPeriod` first loaded; null if it never has. */
  usedSinceGrant: number | null;
}): number {
  const before = parsePeriod(input.previousPeriod);
  const after = parsePeriod(input.nextPeriod);
  if (!before || !after || before.when !== after.when) return input.allowance;
  if (after.locked) return Math.min(input.remaining, input.allowance);
  if (input.usedSinceGrant === null) return input.allowance;
  return Math.min(input.allowance, Math.max(input.remaining, input.allowance - input.usedSinceGrant));
}

const isWeek = (when: string) => /^w\d{4}-\d{2}-\d{2}$/.test(when);

/**
 * True when `nextPeriod` is for an older week than the stored `previousPeriod`: a
 * request that read the clock just before Saturday 00:00 Cairo and locked the row
 * after another request moved it to the new week. Such a move is skipped, so the key
 * never goes back a week and the old week's allowance is never granted twice. Week
 * keys (`w<YYYY-MM-DD>`) sort as strings; a legacy key (a month or a renewal date,
 * from before the weekly switch) is older than any week key, so it never blocks.
 */
export function isOlderPeriod(previousPeriod: string | null, nextPeriod: string): boolean {
  const before = parsePeriod(previousPeriod);
  const after = parsePeriod(nextPeriod);
  if (!before || !after || !isWeek(before.when)) return false;
  return !isWeek(after.when) || after.when < before.when;
}
