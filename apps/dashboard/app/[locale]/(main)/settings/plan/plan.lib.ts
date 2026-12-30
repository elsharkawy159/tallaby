import { FREE_ORDER_FEE_PIASTRES, effectivePlanId } from "@workspace/lib/billing";
import {
  intervalFreeMonths,
  monthlyEquivalentPiastres,
  PLAN_INTERVALS,
  planPiastres,
  type PaidPlanId,
  type PlanInterval,
} from "@workspace/lib/billing/plan-prices";
import {
  decideRenewNow,
  decideSchedule,
  decideStart,
  resolvePlanInterval,
  type PlanSnapshot,
} from "@workspace/lib/billing/plan-transition";
import { PLANS, PLAN_NAMES, aiCreditsMonthlyShown, resolvePlanId, type PlanId } from "@workspace/lib/plans";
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
  | "renewed_ahead"
  | "period_changed"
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
  "renewed_ahead",
  "period_changed",
  "unauthorized",
  "generic",
];

/** Plan names stay Latin in both languages (Plus, Pro). */
export const PAID_NAMES: Record<PaidPlanId, string> = { basic: PLAN_NAMES.basic, pro: PLAN_NAMES.pro };

export type TopUpPrompt = { missingPiastres: number; missingText: string };

export type ConfirmCopy = {
  titleKey: string;
  bodyKey: string;
  values: Record<string, string>;
};

export type PlanCardAction =
  | { kind: "none" }
  | {
      /** `renew`: the same plan for a longer period, added after the days already paid. */
      kind: "start" | "upgrade" | "renew";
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
  /** Longer periods only: the price of one month of it, rounded. */
  perMonthText: string | null;
  /** A bigger plan that can't start for this period: it needs the seller's own period or a longer one. */
  needsInterval: PlanInterval | null;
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
  "actions.renew",
  "actions.schedule",
  "actions.cancel",
  "actions.undo",
  "confirmStartTitle",
  "confirmStartBody",
  "confirmUpgradeTitle",
  "confirmUpgradeBody",
  "confirmUpgradeBodyDate",
  "confirmRenewTitle",
  "confirmRenewBody",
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

const CONFIRM_KEYS = {
  start: { titleKey: "confirmStartTitle", bodyKey: "confirmStartBody" },
  upgrade: { titleKey: "confirmUpgradeTitle", bodyKey: "confirmUpgradeBody" },
  renew: { titleKey: "confirmRenewTitle", bodyKey: "confirmRenewBody" },
} as const;

const periodDate = (value: string | Date | null, locale: string) =>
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
      needsInterval: null,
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
    let needsInterval: PlanInterval | null = null;

    if (!adminGranted && !isTarget) {
      const sameAsNow = current === plan && currentInterval === interval;
      if (sameAsNow) {
        if (scheduled) action = { kind: "undo", labelKey: "actions.undo" };
      } else {
        const start = decideStart(state, plan, interval, now);
        if (start.ok && start.kind === "charge") {
          const kind = start.extends ? "renew" : paid ? "upgrade" : "start";
          action = {
            kind,
            plan,
            interval,
            chargePiastres,
            chargeText,
            topUp: shortfall(chargePiastres, spendable, locale),
            labelKey: `actions.${kind}`,
            confirm: {
              ...CONFIRM_KEYS[kind],
              // The date is said when there is one: an upgrade ends days already paid for.
              ...(kind === "upgrade" && periodEndText ? { bodyKey: "confirmUpgradeBodyDate" } : {}),
              values: { plan: name, interval, amount: chargeText, date: periodEndText ?? "", newEnd: periodDate(start.expiresAt, locale) },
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
        } else if (plan === "pro" && current === "basic") {
          needsInterval = currentInterval;
        }
      }
    }

    return {
      id: plan,
      current: current === plan,
      scheduledHere: isTarget,
      priceText: chargeText,
      perMonthText: interval === "monthly" ? null : formatPiastres(monthlyEquivalentPiastres(plan, interval), locale),
      needsInterval,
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

export type RenewOption = {
  interval: PlanInterval;
  priceText: string;
  perMonthText: string | null;
  freeMonths: number;
  /** The end of the paid time after this renewal. */
  newEndText: string;
  chargePiastres: number;
  topUp: TopUpPrompt | null;
};

export type RenewModel = {
  plan: PaidPlanId;
  /** The end date the seller agrees to extend, sent back so a moved date never charges twice. */
  periodEnd: string;
  periodEndText: string;
  current: PlanInterval;
  /** A scheduled change or cancel, which renewing drops. */
  dropsSchedule: boolean;
  options: RenewOption[];
};

type WalletOptions = Pick<PlanPageOptions, "locale" | "walletPiastres" | "overdraftPiastres" | "now">;

/**
 * "Renew now": what each period costs and where it moves the end date. Null when
 * there is nothing to renew (Free, a grant) or the plan is already paid more
 * than a year ahead. The server decides again (`renewPlanNow`).
 */
export function buildRenewModel(state: PlanSellerState, options: WalletOptions): RenewModel | null {
  const { locale } = options;
  const now = options.now ?? new Date();
  const spendable = spendablePiastres(options.walletPiastres, options.overdraftPiastres);
  const decisions = PLAN_INTERVALS.flatMap((interval) => {
    const decision = decideRenewNow(state, interval, now);
    return decision.ok ? [decision] : [];
  });
  const [first] = decisions;
  if (!first) return null;
  return {
    plan: first.plan,
    periodEnd: first.periodStart.toISOString(),
    periodEndText: periodDate(first.periodStart, locale),
    current: resolvePlanInterval(state.planInterval),
    dropsSchedule: state.planNext != null || state.planCancelAtPeriodEnd,
    options: decisions.map(({ plan, interval, chargePiastres, expiresAt }) => ({
      interval,
      priceText: formatPiastres(chargePiastres, locale),
      perMonthText: interval === "monthly" ? null : formatPiastres(monthlyEquivalentPiastres(plan, interval), locale),
      freeMonths: intervalFreeMonths(interval),
      newEndText: periodDate(expiresAt, locale),
      chargePiastres,
      topUp: shortfall(chargePiastres, spendable, locale),
    })),
  };
}

/** What the next automatic renewal takes, from which date, and whether the wallet covers it. Null when nothing renews. */
export function nextRenewal(
  state: PlanSellerState,
  options: WalletOptions,
): { plan: PaidPlanId; interval: PlanInterval; amountText: string; dateText: string; topUp: TopUpPrompt | null } | null {
  const { locale } = options;
  const current = effectivePlanId(
    { plan: state.plan, planExpiresAt: state.planExpiresAt, planGraceUntil: state.planGraceUntil },
    options.now ?? new Date(),
  );
  if (current === "free" || state.planAdminGranted || state.planCancelAtPeriodEnd || !state.planExpiresAt) return null;
  const next = state.planNext ? resolvePlanId(state.planNext) : current;
  if (next === "free") return null;
  const interval = resolvePlanInterval((state.planNext && state.planNextInterval) || state.planInterval);
  const chargePiastres = planPiastres(next, interval);
  return {
    plan: next,
    interval,
    amountText: formatPiastres(chargePiastres, locale),
    dateText: periodDate(state.planExpiresAt, locale),
    // A renewal is taken like any plan charge: from the balance and the allowed overdraft.
    topUp: shortfall(chargePiastres, spendablePiastres(options.walletPiastres, options.overdraftPiastres), locale),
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
  if (code === "insufficient_balance" && "chargePiastres" in action) {
    topUp = shortfall(action.chargePiastres, spendable, locale);
  }
  return { messageKey: `errors.${code}`, topUp };
}
