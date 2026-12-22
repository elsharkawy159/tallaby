import { isPaidActive } from "./billing.lib";

/**
 * Activation and the trial before a top-up (ROADMAP.md F-68, F-84, F-84i; the
 * owner's rules of 2026-11-17 are in docs/seller-top-up-rules.md). Three
 * separate answers:
 *
 * - `activated`: one approved top-up, ever having a store wallet balance above
 *   zero (a gift, an admin credit), or active Pro. It is for good. Until then a
 *   Free seller has 5 AI requests a month while the trial days last and none
 *   after them (`trialDaysOver`), and their campaign and win-back emails are held.
 * - `ordersLocked`: always false since 2026-12-01 (owner: a seller who isn't
 *   activated sees orders, customers and sales totals normally, with full
 *   details in the bell, push and emails, during the trial and after it). Kept
 *   so the shape doesn't change; from 2026-11-16 it was true for every seller
 *   not activated.
 * - `storeOffline`: every seller (owner, 2026-11-17). Not activated, the trial's
 *   DAYS have run out (the second order alone never does it) and no manual
 *   top-up is waiting for review: every store of the seller shows the
 *   store-offline page and takes no new orders, like an unpublished store, and
 *   the seller can't put one back online. Activation brings it back at once.
 *
 * The grace window (`grace`) no longer opens orders: it only times the store
 * going offline and its countdown. It starts at sign-up, never before
 * ORDER_GRACE_START_FLOOR (so every seller not activated on 2026-11-09 counts
 * from then), and ends at the earlier of its days later or the seller's second
 * real order since it started. Sellers created before SHORT_GRACE_FROM get
 * ORDER_GRACE_DAYS; from SHORT_GRACE_FROM, ORDER_GRACE_DAYS_SHORT; from
 * NEW_GRACE_FROM, ORDER_GRACE_DAYS_NEW. Every cohort gets 3 days since the EGP switch (owner, 2026-12-22); the three names and dates stay so no import breaks. Before billing is live
 * nothing applies.
 */
export const ORDER_GRACE_DAYS = 3;
/** The window of sellers created from SHORT_GRACE_FROM until NEW_GRACE_FROM. */
export const ORDER_GRACE_DAYS_SHORT = 3;
/** The window of sellers created on or after NEW_GRACE_FROM: what tallaby.com promises a new seller (owner, 2026-12-03). */
export const ORDER_GRACE_DAYS_NEW = 3;
/** 2026-11-09 00:00 Cairo: the owner's decision; nobody's grace starts earlier. */
export const ORDER_GRACE_START_FLOOR = "2026-11-09T00:00:00+02:00";
/**
 * Cohort boundary (owner, 2026-11-15): once 7 days against 14, both 3 days now; earlier
 * and later sellers differ only by name. Either way the stores go offline when
 * the days run out (owner, 2026-11-17).
 */
export const SHORT_GRACE_FROM = "2026-11-16T00:00:00+02:00";
/**
 * Sellers created at or after this instant (Cairo) get the 3-day window (owner,
 * 2026-12-03: "new stores who sign up after next deployment"). It must not be
 * earlier than the deploy. Deploying
 * later than this? Move it to the deploy time first.
 */
export const NEW_GRACE_FROM = "2026-12-04T00:00:00+02:00";

const DAY_MS = 86_400_000;

export type OrderGrace = {
  /** ISO time the window closes (or closed): its days (orderGraceDays) after its start, or the second order, whichever came first. */
  endsAt: string;
  /** A real order arrived inside the window, so the next one ends it. */
  firstOrderReceived: boolean;
  /** Why the window is over; null while it is open. */
  endedBy: "second_order" | "days" | null;
  /** When the trial's days end: the stores go offline and AI stops unless the seller is activated (never moved by orders). */
  offlineAt: string;
};

export type OrderLock = {
  /** Activated (or the USD switch is off): full AI allowance, campaign and win-back emails. */
  activated: boolean;
  /** Always false since 2026-12-01: orders are never hidden (owner). Kept so the shape doesn't change. */
  ordersLocked: boolean;
  /** Always null since 2026-11-16. Kept so the shape doesn't change. */
  firstOrderId: string | null;
  /** A manual top-up is waiting for approval, so the message says it's in review. */
  pendingReview: boolean;
  /** Not activated: the grace window, which now only times the store going offline. Null once activated or before the USD switch. */
  grace: OrderGrace | null;
  /** Every store of the seller is offline for billing: days over, not activated, no top-up in review. */
  storeOffline: boolean;
};

export const ORDERS_UNLOCKED: OrderLock = {
  activated: true,
  ordersLocked: false,
  firstOrderId: null,
  pendingReview: false,
  grace: null,
  storeOffline: false,
};

export type ActivationInput = {
  billingLive: boolean;
  seller: { plan: string | null; planExpiresAt: string | null; planGraceUntil: string | null } | null;
  hasTopUp: boolean;
  /** The balance is above zero now, or a USD ledger entry once left it above zero. */
  hasHadPositiveBalance: boolean;
  at?: Date;
};

/** Activated for good, or nothing applies (before the switch, or no seller row). */
export function isActivated(input: ActivationInput): boolean {
  if (!input.billingLive || !input.seller) return true;
  return isPaidActive(input.seller, input.at) || input.hasTopUp || input.hasHadPositiveBalance;
}

/** When a seller's grace window starts: sign-up, but never before ORDER_GRACE_START_FLOOR. */
export function orderGraceStart(sellerCreatedAt: string | null | undefined): Date {
  const floor = new Date(ORDER_GRACE_START_FLOOR);
  const created = sellerCreatedAt ? new Date(sellerCreatedAt) : null;
  return created && Number.isFinite(created.getTime()) && created > floor ? created : floor;
}

function validDate(value: string | null | undefined): Date | null {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? date : null;
}

/** The length of this seller's grace window in days. Unknown sign-up = ORDER_GRACE_DAYS. In SQL: trialEndSql (order-lock.server.ts). */
export function orderGraceDays(sellerCreatedAt: string | null | undefined): number {
  const created = validDate(sellerCreatedAt)?.getTime();
  if (created === undefined) return ORDER_GRACE_DAYS;
  if (created >= new Date(NEW_GRACE_FROM).getTime()) return ORDER_GRACE_DAYS_NEW;
  return created >= new Date(SHORT_GRACE_FROM).getTime() ? ORDER_GRACE_DAYS_SHORT : ORDER_GRACE_DAYS;
}

/** When the window's days end (whatever the orders), from sign-up and the rule. */
function graceDaysEnd(sellerCreatedAt: string | null | undefined): Date {
  return new Date(orderGraceStart(sellerCreatedAt).getTime() + orderGraceDays(sellerCreatedAt) * DAY_MS);
}

/**
 * Fast path for the storefront, from the sign-up time alone (no queries): false
 * means the seller's stores can't be offline for billing at `at`, so the
 * activation check can be skipped. True for every seller whose trial days are
 * over, activated or not; then activation (`getOrderLock(...).storeOffline`)
 * decides.
 */
export function storeMayBeBillingOffline(sellerCreatedAt: string | null | undefined, at: Date = new Date()): boolean {
  return at.getTime() >= graceDaysEnd(sellerCreatedAt).getTime();
}

/**
 * Not activated and the trial's days are over: AI stops (0 requests) until the
 * seller is activated. Unlike `storeOffline`, a manual top-up in review changes
 * nothing here (docs/seller-top-up-rules.md §4, §5).
 */
export function trialDaysOver(lock: Pick<OrderLock, "activated" | "grace">, at: Date = new Date()): boolean {
  return !lock.activated && lock.grace !== null && at.getTime() >= new Date(lock.grace.offlineAt).getTime();
}

/** Whole days until the seller's stores go offline, rounded up (0 once the days are over). */
export function daysUntilOffline(grace: Pick<OrderGrace, "offlineAt">, at: Date = new Date()): number {
  return Math.max(0, Math.ceil((new Date(grace.offlineAt).getTime() - at.getTime()) / DAY_MS));
}

/** Whole days left in an open window, rounded up (0 once it is over). */
export function graceDaysLeft(grace: Pick<OrderGrace, "endsAt" | "endedBy">, at: Date = new Date()): number {
  if (grace.endedBy) return 0;
  return Math.max(0, Math.ceil((new Date(grace.endsAt).getTime() - at.getTime()) / DAY_MS));
}

export function orderLockState(
  input: ActivationInput & {
    seller: (ActivationInput["seller"] & { createdAt?: string | null }) | null;
    hasPendingManualTopUp: boolean;
    /** The seller's first two real orders since the grace start, oldest first (orderGraceStart). */
    firstOrders: { id: string; createdAt: string }[];
  },
): OrderLock {
  // Before the switch nothing changes.
  if (isActivated(input)) return ORDERS_UNLOCKED;
  const at = input.at ?? new Date();
  const start = orderGraceStart(input.seller?.createdAt);
  const daysEnd = graceDaysEnd(input.seller?.createdAt);
  // Orders from before the start never count (the caller only passes later ones; checked again here).
  const orders = input.firstOrders.filter((order) => new Date(order.createdAt) >= start);
  const second = orders[1] ? new Date(orders[1].createdAt) : null;

  const endedBy: OrderGrace["endedBy"] = second && second < daysEnd ? "second_order" : at >= daysEnd ? "days" : null;
  const endsAt = endedBy === "second_order" ? second! : daysEnd;
  return {
    activated: false,
    // Orders are never hidden, during the trial or after it (owner, 2026-12-01).
    ordersLocked: false,
    firstOrderId: null,
    pendingReview: input.hasPendingManualTopUp,
    grace: {
      endsAt: endsAt.toISOString(),
      firstOrderReceived: orders.length > 0,
      endedBy,
      offlineAt: daysEnd.toISOString(),
    },
    // Only the days take a store offline, never the second order; a top-up in review keeps it online.
    storeOffline: at >= daysEnd && !input.hasPendingManualTopUp,
  };
}
