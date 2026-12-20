import { FREE_ORDER_FEE_USD_CENTS, effectivePlanId } from "@workspace/lib/billing";
import {
  formatPlanPrice,
  planLocalPrice,
  planUsdCents,
  type PaidPlanId,
  type PlanInterval,
  type PriceCurrency,
} from "@workspace/lib/billing/plan-prices";
import { decideSchedule, decideStart, resolvePlanInterval, type PlanSnapshot } from "@workspace/lib/billing/plan-transition";
import { PLANS, aiCreditsMonthlyShown, resolvePlanId, type PlanId } from "@workspace/lib/plans";
import { formatDate } from "@/lib/i18n/format";
import { formatUsdShort } from "@/lib/billing/order-lock-copy.lib";

/**
 * The plan page's cards (Growth plan design, "Plan change charging"). Pure: from
 * the seller's plan columns, the picked interval and currency, says what each
 * card shows and which button it has. The button rules come from the same
 * `decideStart` / `decideSchedule` the server runs, so the page never offers a
 * move the server refuses. Display only: the server action re-checks and charges.
 */

export type PlanSellerState = PlanSnapshot;

export type PlanActionError =
  | "not_live"
  | "insufficient_balance"
  | "already_on_plan"
  | "not_upgrade"
  | "not_downgrade"
  | "not_paid"
  | "not_found"
  | "unauthorized"
  | "generic";

export const PLAN_ACTION_ERRORS: readonly PlanActionError[] = [
  "not_live",
  "insufficient_balance",
  "already_on_plan",
  "not_upgrade",
  "not_downgrade",
  "not_paid",
  "not_found",
  "unauthorized",
  "generic",
];

/** Plan names stay Latin in both languages (Growth, Pro). */
export const PAID_NAMES: Record<PaidPlanId, string> = { growth: "Growth", pro: "Pro" };

export type TopUpPrompt = { missingCents: number; missingText: string };

export type ConfirmCopy = {
  titleKey: string;
  bodyKey: string;
  values: Record<string, string>;
};

export type PlanCardAction =
  | { kind: "none" }
  | {
      kind: "start" | "upgrade";
      plan: PaidPlanId;
      interval: PlanInterval;
      chargeCents: number;
      chargeText: string;
      /** The wallet can't pay it: show the missing dollars and the top-up link instead of the button. */
      topUp: TopUpPrompt | null;
      labelKey: string;
      confirm: ConfirmCopy;
    }
  | { kind: "schedule"; plan: PaidPlanId; interval: PlanInterval; dateText: string; labelKey: string; confirm: ConfirmCopy }
  | { kind: "cancel"; dateText: string; labelKey: string; confirm: ConfirmCopy }
  | { kind: "undo"; labelKey: string };

export type PlanCardModel = {
  id: PlanId;
  /** The plan in force (any interval). */
  current: boolean;
  /** The change already scheduled lands on this card. */
  scheduledHere: boolean;
  priceText: string;
  /** Yearly only: the price of one month of it, rounded. */
  perMonthText: string | null;
  /** What the USD wallet is debited for this card's price; null on Free. */
  debitText: string | null;
  debitKey: "debitMonthly" | "debitYearly" | null;
  limits: {
    stores: number;
    credits: number;
    emails: number;
    /** null = no limit. */
    languages: number | null;
    staff: number;
    orderFeeCents: number;
  };
  action: PlanCardAction;
};

export type PlanPageModel = {
  current: PlanId;
  currentInterval: PlanInterval | null;
  periodEndText: string | null;
  /**
   * The hero's date line (`planLive.<key>`, `{date}`): renews, changes or ends on
   * the period end; while a renewal is in grace (the period end has passed) the
   * day to add balance by; a grant's end. Null on Free.
   */
  periodLine: { key: "renewsOn" | "changesOn" | "endsOn" | "graceKeep" | "grantedUntil" | "granted"; date: string } | null;
  adminGranted: boolean;
  scheduled: { plan: PlanId; interval: PlanInterval | null; dateText: string } | null;
  cards: PlanCardModel[];
};

export type PlanPageOptions = {
  interval: PlanInterval;
  currency: PriceCurrency;
  locale: string;
  /** The store wallet balance in US cents (may be negative). */
  walletCents: number;
  /**
   * How far below zero a plan charge may take the wallet, in US cents: the
   * wallet's `negative_limit` (NULL = 0), the rule `postStoreWalletEntry`
   * enforces for `enforceNegativeLimit` purchases. Default 0.
   */
  overdraftCents?: number;
  now?: Date;
};

/** What the wallet can pay for an optional purchase: balance plus the allowed overdraft, in US cents. */
export function spendableCents(walletCents: number, overdraftCents = 0): number {
  return walletCents + Math.max(0, overdraftCents);
}

/** The dollars still missing for a charge (a negative wallet adds to it), or null when it can be paid. */
export function shortfall(chargeCents: number, spendable: number, locale: string): TopUpPrompt | null {
  const missing = chargeCents - spendable;
  return missing > 0 ? { missingCents: missing, missingText: formatUsdShort(missing, locale) } : null;
}

/** Every planLive message key this module hands out (the test checks ar and en have them). */
export const PLAN_MESSAGE_KEYS = [
  "actions.start",
  "actions.upgrade",
  "actions.schedule",
  "actions.cancel",
  "actions.undo",
  "confirmStartTitle",
  "confirmStartBody",
  "confirmUpgradeTitle",
  "confirmUpgradeBody",
  "confirmScheduleTitle",
  "confirmScheduleBody",
  "confirmCancelTitle",
  "confirmCancelBody",
  "debitMonthly",
  "debitYearly",
  "renewsOn",
  "changesOn",
  "endsOn",
  "graceKeep",
  "grantedUntil",
  "granted",
] as const;

const periodDate = (value: string | null, locale: string) =>
  value ? formatDate(value, locale, { dateStyle: "medium", timeZone: "Africa/Cairo" }) : "";

export function buildPlanPage(state: PlanSellerState, options: PlanPageOptions): PlanPageModel {
  const { interval, currency, locale } = options;
  const spendable = spendableCents(options.walletCents, options.overdraftCents);
  const now = options.now ?? new Date();
  const usd = (cents: number) => formatUsdShort(cents, locale);
  const current = effectivePlanId(
    { plan: state.plan, planExpiresAt: state.planExpiresAt, planGraceUntil: state.planGraceUntil },
    now,
  );
  const paid = current !== "free";
  const currentInterval = paid ? resolvePlanInterval(state.planInterval) : null;
  const adminGranted = paid && state.planAdminGranted;
  const periodEndText = paid && state.planExpiresAt ? periodDate(state.planExpiresAt, locale) : null;

  const scheduledPlan: PlanId | null = !paid || adminGranted
    ? null
    : state.planCancelAtPeriodEnd
      ? "free"
      : state.planNext
        ? resolvePlanId(state.planNext)
        : null;
  const scheduledInterval = scheduledPlan && scheduledPlan !== "free" ? resolvePlanInterval(state.planNextInterval ?? state.planInterval) : null;
  const scheduled = scheduledPlan ? { plan: scheduledPlan, interval: scheduledInterval, dateText: periodEndText ?? "" } : null;

  const freeCard = (): PlanCardModel => {
    const isTarget = scheduled?.plan === "free";
    let action: PlanCardAction = { kind: "none" };
    if (paid && !adminGranted && !isTarget && decideSchedule(state, { plan: "free" }, now).ok) {
      const name = PAID_NAMES[current as PaidPlanId];
      action = {
        kind: "cancel",
        dateText: periodEndText ?? "",
        labelKey: "actions.cancel",
        confirm: { titleKey: "confirmCancelTitle", bodyKey: "confirmCancelBody", values: { plan: name, date: periodEndText ?? "" } },
      };
    }
    return {
      id: "free",
      current: !paid,
      scheduledHere: isTarget,
      priceText: formatPlanPrice(currency, 0, locale),
      perMonthText: null,
      debitText: null,
      debitKey: null,
      limits: limitsOf("free", FREE_ORDER_FEE_USD_CENTS),
      action,
    };
  };

  const paidCard = (plan: PaidPlanId): PlanCardModel => {
    const chargeCents = planUsdCents(plan, interval);
    const chargeText = usd(chargeCents);
    const name = PAID_NAMES[plan];
    const isTarget = scheduled != null && scheduled.plan === plan && scheduled.interval === interval;
    let action: PlanCardAction = { kind: "none" };

    if (!adminGranted && !isTarget) {
      const sameAsNow = current === plan && currentInterval === interval;
      if (sameAsNow) {
        if (scheduled) action = { kind: "undo", labelKey: "actions.undo" };
      } else {
        const start = decideStart(state, plan, interval, now);
        if (start.ok && start.kind === "charge") {
          const kind = paid ? "upgrade" : "start";
          action = {
            kind,
            plan,
            interval,
            chargeCents,
            chargeText,
            topUp: shortfall(chargeCents, spendable, locale),
            labelKey: kind === "start" ? "actions.start" : "actions.upgrade",
            confirm: {
              titleKey: kind === "start" ? "confirmStartTitle" : "confirmUpgradeTitle",
              bodyKey: kind === "start" ? "confirmStartBody" : "confirmUpgradeBody",
              values: { plan: name, interval, amount: chargeText },
            },
          };
        } else if (paid && decideSchedule(state, { plan, interval }, now).ok) {
          const date = periodEndText ?? "";
          action = {
            kind: "schedule",
            plan,
            interval,
            dateText: date,
            labelKey: "actions.schedule",
            confirm: {
              titleKey: "confirmScheduleTitle",
              bodyKey: "confirmScheduleBody",
              values: { plan: name, interval, date, amount: chargeText },
            },
          };
        }
      }
    }

    const local = planLocalPrice(currency, plan, interval);
    return {
      id: plan,
      current: current === plan,
      scheduledHere: isTarget,
      priceText: formatPlanPrice(currency, local, locale),
      perMonthText: interval === "yearly" ? formatPlanPrice(currency, Math.round(local / 12), locale) : null,
      debitText: chargeText,
      debitKey: interval === "yearly" ? "debitYearly" : "debitMonthly",
      limits: limitsOf(plan, 0),
      action,
    };
  };

  const inGrace =
    paid && !adminGranted && state.planGraceUntil != null && state.planExpiresAt != null && new Date(state.planExpiresAt) <= now;
  const periodLine: PlanPageModel["periodLine"] = !paid
    ? null
    : adminGranted
      ? periodEndText
        ? { key: "grantedUntil", date: periodEndText }
        : { key: "granted", date: "" }
      : inGrace
        ? { key: "graceKeep", date: periodDate(state.planGraceUntil, locale) }
        : periodEndText
          ? { key: scheduled?.plan === "free" ? "endsOn" : scheduled ? "changesOn" : "renewsOn", date: periodEndText }
          : null;

  return {
    current,
    currentInterval,
    periodEndText,
    periodLine,
    adminGranted,
    scheduled,
    cards: [freeCard(), paidCard("growth"), paidCard("pro")],
  };
}

function limitsOf(plan: PlanId, orderFeeCents: number): PlanCardModel["limits"] {
  const limits = PLANS[plan];
  return {
    stores: limits.maxStores,
    credits: aiCreditsMonthlyShown(plan),
    emails: limits.emailsMonthly,
    languages: limits.maxStoreLanguages,
    staff: limits.maxStaff,
    orderFeeCents,
  };
}

const KNOWN_ERRORS = new Set<string>(PLAN_ACTION_ERRORS);

/**
 * The message for a failed action, and for a short wallet the dollars still
 * missing (from the price the card asked for), so the top-up link can say it.
 */
export function planErrorView(
  error: string,
  action: PlanCardAction,
  /** Balance plus allowed overdraft, in US cents (`spendableCents`). */
  spendable: number,
  locale: string,
): { messageKey: string; topUp: TopUpPrompt | null } {
  const code = KNOWN_ERRORS.has(error) ? error : "generic";
  let topUp: TopUpPrompt | null = null;
  if (code === "insufficient_balance" && (action.kind === "start" || action.kind === "upgrade")) {
    topUp = shortfall(action.chargeCents, spendable, locale);
  }
  return { messageKey: `errors.${code}`, topUp };
}
