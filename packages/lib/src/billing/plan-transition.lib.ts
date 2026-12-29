/**
 * Plan change decisions (Basic plan design, "Plan change charging", owner
 * 2026-12-19). Pure: given the seller's plan columns and a time, says what to
 * charge and which state comes next. `plan-billing.server.ts` applies the
 * answer under the seller row lock and charges through `postStoreWalletEntry`.
 *
 * - Upgrade (Basic to Pro): now, full new price, new period from now, no
 *   proration and no credit for the old period.
 * - Renew now, or the same plan for a longer period (owner, 2026-12-29, F-195):
 *   paid now, and the new period is added after the current end, so no paid
 *   day is lost.
 * - Downgrade or cancel: at period end (`planNext`), no refund.
 * - Failed renewal: `PLAN_GRACE_DAYS` of grace, then Free; a longer period gets no more.
 */

import { resolvePlanId, type PlanId } from "../plans";
import { addMonths, addPeriod, effectivePlanId, PLAN_GRACE_DAYS } from "./billing.lib";
import { intervalMonths, PLAN_INTERVALS, planPiastres, type PaidPlanId, type PlanInterval } from "./plan-prices.lib";

export type PlanSnapshot = {
  plan: string | null;
  planInterval: string | null;
  planExpiresAt: string | null;
  planGraceUntil: string | null;
  planCancelAtPeriodEnd: boolean;
  planAdminGranted: boolean;
  planNext: string | null;
  planNextInterval: string | null;
};

export function resolvePlanInterval(value: string | null | undefined): PlanInterval {
  return PLAN_INTERVALS.find((interval) => interval === value) ?? "monthly";
}

const isShorter = (next: PlanInterval, current: PlanInterval) => intervalMonths(next) < intervalMonths(current);

const RANK: Record<PlanId, number> = { free: 0, basic: 1, pro: 2 };

/** The plan in force at `now`: the dates decide (grace included), as everywhere else. */
const activePlan = (seller: PlanSnapshot, now: Date): PlanId =>
  effectivePlanId({ plan: seller.plan, planExpiresAt: seller.planExpiresAt, planGraceUntil: seller.planGraceUntil }, now);

/** How far ahead of now the paid time may already reach for one more period to be bought. */
export const RENEW_AHEAD_MONTHS = 12;

export type PeriodCharge = {
  ok: true;
  kind: "charge";
  plan: PaidPlanId;
  interval: PlanInterval;
  chargePiastres: number;
  periodStart: Date;
  expiresAt: Date;
  /** The period follows the one already paid, instead of replacing it. */
  extends: boolean;
};

export type RenewNowDecision = PeriodCharge | { ok: false; error: "not_paid" | "renewed_ahead" };

/**
 * Pays one more period of the current plan now, added after the current end
 * (after the old end while in grace, as the renewal job does). An Admin grant
 * has no paid period to add to. Any scheduled change or cancel is dropped.
 */
export function decideRenewNow(seller: PlanSnapshot, interval: PlanInterval, now: Date): RenewNowDecision {
  const plan = activePlan(seller, now);
  if (plan === "free" || seller.planAdminGranted || !seller.planExpiresAt) return { ok: false, error: "not_paid" };
  const periodStart = new Date(seller.planExpiresAt);
  if (periodStart > addMonths(now, RENEW_AHEAD_MONTHS)) return { ok: false, error: "renewed_ahead" };
  return {
    ok: true,
    kind: "charge",
    plan,
    interval,
    chargePiastres: planPiastres(plan, interval),
    periodStart,
    expiresAt: addPeriod(periodStart, interval),
    extends: true,
  };
}

export type StartDecision =
  | PeriodCharge
  /** The seller asked to keep the plan they have: drop the scheduled change, charge nothing. */
  | { ok: true; kind: "clear_schedule"; chargePiastres: 0 }
  | { ok: false; error: "already_on_plan" | "not_upgrade" | "renewed_ahead" };

/**
 * Buying a paid plan now. A Free or lapsed seller can buy any plan; a seller on
 * an active plan (paid, in grace or admin-granted) can only move up: a higher
 * plan on the same or a longer interval, or the same plan for a longer one,
 * which follows the time already paid (`decideRenewNow`). A higher plan on a
 * shorter interval (Basic yearly to Pro monthly) would throw away a prepaid
 * year, so it is refused.
 * Asking for the current plan and interval after scheduling a change keeps
 * that plan: the schedule is cleared at no charge.
 */
export function decideStart(seller: PlanSnapshot, plan: PaidPlanId, interval: PlanInterval, now: Date): StartDecision {
  const current = activePlan(seller, now);
  if (current !== "free") {
    const currentInterval = resolvePlanInterval(seller.planInterval);
    if (current === plan && currentInterval === interval) {
      const scheduled = seller.planNext != null || seller.planCancelAtPeriodEnd;
      return scheduled ? { ok: true, kind: "clear_schedule", chargePiastres: 0 } : { ok: false, error: "already_on_plan" };
    }
    const longer = isShorter(currentInterval, interval);
    if (plan === current && longer && !seller.planAdminGranted && seller.planExpiresAt) {
      const renewal = decideRenewNow(seller, interval, now);
      return renewal.ok ? renewal : { ok: false, error: "renewed_ahead" };
    }
    const up = (RANK[plan] > RANK[current] && !isShorter(interval, currentInterval)) || (plan === current && longer);
    if (!up) return { ok: false, error: "not_upgrade" };
  }
  return {
    ok: true,
    kind: "charge",
    plan,
    interval,
    chargePiastres: planPiastres(plan, interval),
    periodStart: now,
    expiresAt: addPeriod(now, interval),
    extends: false,
  };
}

export type ScheduleDecision =
  | { ok: true; planNext: PlanId | null; planNextInterval: PlanInterval | null; planCancelAtPeriodEnd: boolean }
  | { ok: false; error: "not_paid" | "already_on_plan" | "not_downgrade" };

/**
 * The plan that takes over when the paid period ends; `null` clears it. Only a
 * seller on an active, self-paid plan has a period end to schedule against.
 * A higher plan is bought now (`decideStart`), never scheduled.
 */
export function decideSchedule(
  seller: PlanSnapshot,
  next: { plan: PlanId; interval?: PlanInterval } | null,
  now: Date,
): ScheduleDecision {
  const current = activePlan(seller, now);
  if (current === "free" || seller.planAdminGranted) return { ok: false, error: "not_paid" };
  if (next === null) return { ok: true, planNext: null, planNextInterval: null, planCancelAtPeriodEnd: false };
  if (next.plan === "free") return { ok: true, planNext: "free", planNextInterval: null, planCancelAtPeriodEnd: true };
  if (RANK[next.plan] > RANK[current]) return { ok: false, error: "not_downgrade" };
  const currentInterval = resolvePlanInterval(seller.planInterval);
  const nextInterval = next.interval ?? currentInterval;
  if (next.plan === current && nextInterval === currentInterval) return { ok: false, error: "already_on_plan" };
  return { ok: true, planNext: next.plan, planNextInterval: nextInterval, planCancelAtPeriodEnd: false };
}

export type RenewalDecision =
  | { kind: "skip" }
  | { kind: "end" }
  | { kind: "charge"; plan: PaidPlanId; interval: PlanInterval; chargePiastres: number; periodStart: Date; expiresAt: Date };

/**
 * What a due renewal does. The new period starts at the old period end, which
 * is also the charge claim, so a replay after the dates moved is a skip and a
 * replay before they moved claims the same reference and charges nothing.
 */
export function decideRenewal(seller: PlanSnapshot, now: Date): RenewalDecision {
  const plan = resolvePlanId(seller.plan);
  if (plan === "free" || !seller.planExpiresAt) return { kind: "skip" };
  const periodStart = new Date(seller.planExpiresAt);
  if (periodStart > now) return { kind: "skip" };
  if (seller.planAdminGranted || seller.planCancelAtPeriodEnd) return { kind: "end" };

  const interval = resolvePlanInterval(seller.planInterval);
  let nextPlan: PaidPlanId = plan;
  let nextInterval = interval;
  if (seller.planNext != null) {
    const scheduled = resolvePlanId(seller.planNext);
    if (scheduled === "free") return { kind: "end" };
    nextPlan = scheduled;
    nextInterval = seller.planNextInterval ? resolvePlanInterval(seller.planNextInterval) : interval;
  }
  return {
    kind: "charge",
    plan: nextPlan,
    interval: nextInterval,
    chargePiastres: planPiastres(nextPlan, nextInterval),
    periodStart,
    expiresAt: addPeriod(periodStart, nextInterval),
  };
}

export type RenewalFailureDecision = { kind: "start_grace"; graceUntil: Date } | { kind: "in_grace" } | { kind: "end" };

/** The wallet couldn't pay: grace once, the same length for every interval, then Free. */
export function decideRenewalFailure(seller: Pick<PlanSnapshot, "planGraceUntil">, now: Date): RenewalFailureDecision {
  if (!seller.planGraceUntil) return { kind: "start_grace", graceUntil: new Date(now.getTime() + PLAN_GRACE_DAYS * 86_400_000) };
  return new Date(seller.planGraceUntil) <= now ? { kind: "end" } : { kind: "in_grace" };
}
