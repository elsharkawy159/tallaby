import { FREE_ORDER_FEE_PIASTRES, effectivePlanId } from "@workspace/lib/billing";
import {
  planPiastres,
  yearlyMonthlyEquivalentPiastres,
  type PaidPlanId,
  type PlanInterval,
} from "@workspace/lib/billing/plan-prices";
import { decideSchedule, decideStart, resolvePlanInterval, type PlanSnapshot } from "@workspace/lib/billing/plan-transition";
import { PLANS, aiCreditsMonthlyShown, resolvePlanId, type PlanId } from "@workspace/lib/plans";
import { formatDate, formatPiastres } from "@/lib/i18n/format";

/**
 * The plan page's cards (Basic plan design, "Plan change charging"). Pure: from
 * the seller's plan columns, the picked interval, says what each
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

/** Plan names stay Latin in both languages (Basic, Pro). */
export const PAID_NAMES: Record<PaidPlanId, string> = { basic: "Basic", pro: "Pro" };

export type TopUpPrompt = { missingPiastres: number; missingText: string };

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
      chargePiastres: number;
      chargeText: string;
      /** The wallet can't pay it: show the missing amount and the top-up link instead of the button. */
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
  limits: {
    stores: number;
    credits: number;
    emails: number;
    /** null = no limit. */
    languages: number | null;
    staff: number;
    orderFeePiastres: number;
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
  locale: string;
  /** The store wallet balance in piastres (may be negative). */
  walletPiastres: number;
  /**
   * How far below zero a plan charge may take the wallet, in piastres: the
   * wallet's `negative_limit` (NULL = 0), the rule `postStoreWalletEntry`
   * enforces for `enforceNegativeLimit` purchases. Default 0.
   */
  overdraftPiastres?: number;
  now?: Date;
};

/** What the wallet can pay for an optional purchase: balance plus the allowed overdraft, in piastres. */
export function spendablePiastres(walletPiastres: number, overdraftPiastres = 0): number {
  return walletPiastres + Math.max(0, overdraftPiastres);
}

/** The EGP still missing for a charge (a negative wallet adds to it), or null when it can be paid. */
export function shortfall(chargePiastres: number, spendable: number, locale: string): TopUpPrompt | null {
  const missing = chargePiastres - spendable;
  return missing > 0 ? { missingPiastres: missing, missingText: formatPiastres(missing, locale) } : null;
}

/** One line of a plan card: a `planLive.items.*` message and its values (`<b>` marks what differs between the cards). */
export type PlanCardItem = { key: string; values: Record<string, number> };

/**
 * The card's checklist, the same lines in the same order as the plan cards on
 * tallaby.com (`apps/marketing/components/marketing/pricing/plan-cards.tsx`):
 * the no-fee or unlimited line first, then stores (a single store is not worth
 * a line), languages, team, AI credits (Free: no number; paid: a multiple of
 * Free's, rounded up to 5), campaign emails, then the plan-specific lines.
 * `baseCredits` is Free's monthly credits.
 */
export function planCardItems(id: PlanId, limits: PlanCardModel["limits"], baseCredits: number): PlanCardItem[] {
  const multiple = Math.ceil(limits.credits / baseCredits / 5 - 1e-9) * 5;
  const common: PlanCardItem[] = [
    ...(limits.stores > 1 ? [{ key: "storesCount", values: { n: limits.stores } }] : []),
    limits.languages === null ? { key: "languagesUnlimited", values: {} } : { key: "languagesCount", values: { n: limits.languages } },
    { key: "staffCount", values: { n: limits.staff } },
    limits.credits > baseCredits ? { key: "creditsMultiple", values: { x: multiple } } : { key: "creditsBase", values: {} },
    { key: "emailsCount", values: { count: limits.emails } },
  ];
  if (id === "free") {
    return [{ key: "unlimited", values: {} }, ...common, { key: "whatsapp", values: {} }, { key: "support", values: {} }];
  }
  return [
    { key: "ordersNoFee", values: {} },
    ...common,
    { key: id === "basic" ? "everythingStarter" : "everythingBasic", values: {} },
    ...(id === "basic" ? [{ key: "setup", values: {} }] : []),
    { key: "support", values: {} },
  ];
}

/** Every planLive message key this module hands out (the test checks ar and en have them). */
export const PLAN_MESSAGE_KEYS = [
  "items.unlimited",
  "items.ordersNoFee",
  "items.storesCount",
  "items.languagesCount",
  "items.languagesUnlimited",
  "items.staffCount",
  "items.creditsBase",
  "items.creditsMultiple",
  "items.emailsCount",
  "items.whatsapp",
  "items.support",
  "items.everythingStarter",
  "items.everythingBasic",
  "items.setup",
  "feePerOrder",
  "noFeePerOrder",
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
  const { interval, locale } = options;
  const spendable = spendablePiastres(options.walletPiastres, options.overdraftPiastres);
  const now = options.now ?? new Date();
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
      priceText: formatPiastres(0, locale),
      perMonthText: null,
      limits: limitsOf("free", FREE_ORDER_FEE_PIASTRES),
      action,
    };
  };

  const paidCard = (plan: PaidPlanId): PlanCardModel => {
    const chargePiastres = planPiastres(plan, interval);
    const chargeText = formatPiastres(chargePiastres, locale);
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
            chargePiastres,
            chargeText,
            topUp: shortfall(chargePiastres, spendable, locale),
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

    return {
      id: plan,
      current: current === plan,
      scheduledHere: isTarget,
      priceText: chargeText,
      perMonthText: interval === "yearly" ? formatPiastres(yearlyMonthlyEquivalentPiastres(plan), locale) : null,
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
    cards: [freeCard(), paidCard("basic"), paidCard("pro")],
  };
}

function limitsOf(plan: PlanId, orderFeePiastres: number): PlanCardModel["limits"] {
  const limits = PLANS[plan];
  return {
    stores: limits.maxStores,
    credits: aiCreditsMonthlyShown(plan),
    emails: limits.emailsMonthly,
    languages: limits.maxStoreLanguages,
    staff: limits.maxStaff,
    orderFeePiastres,
  };
}

const KNOWN_ERRORS = new Set<string>(PLAN_ACTION_ERRORS);

/**
 * The message for a failed action, and for a short wallet the amount still
 * missing (from the price the card asked for), so the top-up link can say it.
 */
export function planErrorView(
  error: string,
  action: PlanCardAction,
  /** Balance plus allowed overdraft, in piastres (`spendablePiastres`). */
  spendable: number,
  locale: string,
): { messageKey: string; topUp: TopUpPrompt | null } {
  const code = KNOWN_ERRORS.has(error) ? error : "generic";
  let topUp: TopUpPrompt | null = null;
  if (code === "insufficient_balance" && (action.kind === "start" || action.kind === "upgrade")) {
    topUp = shortfall(action.chargePiastres, spendable, locale);
  }
  return { messageKey: `errors.${code}`, topUp };
}
