import { cairoMidnight, cairoMonthKey } from "@workspace/lib/billing";
import { getPlanLimits, type PlanId } from "@workspace/lib/plans";

/**
 * The Free plan's 100 replies to try the chat once. Closed while only the pilot
 * stores of Plus and Pro have it (owner, 2026-12-31).
 */
export const FREE_REPLIES_OPEN = false;

export type ReplyAllowance = {
  /** Key of `store_chat_periods`: a Cairo month, or `once`. */
  period: string;
  limit: number;
  /** Null when it never starts again. */
  resetsAt: Date | null;
};

/** The replies a plan has now. The row counts what was used, so a better plan adds the difference at once. */
export function replyAllowance(plan: PlanId, now: Date, freeOpen: boolean = FREE_REPLIES_OPEN): ReplyAllowance {
  const { chatRepliesMonthly, chatRepliesOnce } = getPlanLimits(plan);
  if (chatRepliesMonthly === 0) return { period: "once", limit: freeOpen ? chatRepliesOnce : 0, resetsAt: null };
  const period = cairoMonthKey(now);
  const [year, month] = period.split("-").map(Number) as [number, number];
  return { period, limit: chatRepliesMonthly, resetsAt: cairoMidnight(Date.UTC(year, month, 1)) };
}

/** 00:00 in Cairo of the day that holds `at`. */
export const cairoDayStart = (at: Date): Date => cairoMidnight(Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(at)));

/** Replies one store may use in a day: the seller's number, else a tenth of the month, so one bad day can't empty it. */
export function dailyCapFor(limit: number, chosen: number | null): number {
  return Math.min(limit, chosen ?? Math.ceil(limit / 10));
}
