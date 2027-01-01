import type { ChatAccount, OutsideAccount } from "../accounts/chat-account.server";
import { CHAT_PLANS, CHAT_TRIAL, GRACE_DAYS } from "../accounts/chat-plans.lib";
import { paidMonth } from "../accounts/paid-month.lib";
import { dailyCapFor, replyAllowance, type ReplyAllowance } from "./period.lib";

export const TRIAL_PERIOD = "trial";
export const PACKS_PERIOD = "packs";

const DAY_MS = 86_400_000;

/** A paid plan that still answers: until its last day, and the days of grace after it. */
export function planActive(account: Pick<OutsideAccount, "plan" | "paidUntil">, now: Date): boolean {
  return account.plan !== null && account.paidUntil !== null && now.getTime() < account.paidUntil.getTime() + GRACE_DAYS * DAY_MS;
}

/** The replies an account has now, in the order they are used. Empty when its chat is closed. */
export function allowancesOf(account: ChatAccount, now: Date): ReplyAllowance[] {
  if (account.kind === "seller") return [replyAllowance(account.plan, now)];
  const { plan, paidFrom, paidUntil, boughtReplies, trialEndsAt, siteVerified } = account;
  if (plan && paidFrom && paidUntil && planActive(account, now)) {
    // In the days of grace, what is left of the last paid month.
    const month = paidMonth(paidFrom, new Date(Math.min(now.getTime(), paidUntil.getTime() - 1)));
    const monthly = { period: `p-${month.from}`, limit: CHAT_PLANS[plan].replies, resetsAt: month.until };
    return boughtReplies > 0 ? [monthly, { period: PACKS_PERIOD, limit: boughtReplies, resetsAt: null }] : [monthly];
  }
  if (!trialEndsAt || now >= trialEndsAt || plan) return [];
  return [{ period: TRIAL_PERIOD, limit: siteVerified ? CHAT_TRIAL.replies : CHAT_TRIAL.unverifiedReplies, resetsAt: null }];
}

/** Replies one site may use today. A trial is short, so only the number the person chose limits its days. */
export function dailyCapOf(allowances: ReplyAllowance[], chosen: number | null): number {
  const total = allowances.reduce((sum, { limit }) => sum + limit, 0);
  return allowances[0]?.period === TRIAL_PERIOD ? Math.min(total, chosen ?? total) : dailyCapFor(total, chosen);
}
