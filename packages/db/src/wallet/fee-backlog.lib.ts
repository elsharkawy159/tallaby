/**
 * The fee-on-delivery backlog (owner, 2026-12-01; PLAN.md §13.3): pure rules.
 * While `fee_on_delivery` was on (production: 2026-11-26 20:28:50Z until the
 * owner turned it off), placement charged nothing. Once it is off, every order
 * created in that window pays its fee once, whatever its status, exactly as
 * placement would have charged it: not a test order, not a card order that
 * never reached paid, not a manual link the customer never confirmed. Held
 * (fake or duplicate) parts still pay only if delivered. No I/O here.
 */

/** When the switch went on in production (`platform_switches.changed_at`). */
export const FEE_BACKLOG_DEFAULT_FROM = "2026-11-26T20:28:50Z";

/** A card payment counts as reached once the order is in one of these. */
const PAID_PAYMENT_STATUSES = ["paid", "refunded", "partially_refunded"] as const;

type BacklogOrder = {
  isTest?: boolean | null;
  status?: string | null;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  paidAt?: string | null;
  metadata?: unknown;
};

function awaitingCustomer(metadata: unknown): boolean {
  const manual = (metadata as { manualOrder?: { awaitingCustomer?: unknown } } | null)?.manualOrder;
  return manual?.awaitingCustomer === true;
}

/**
 * Whether placement would have charged this order had the switch been off.
 * Placement runs at checkout for every order except a card order (it runs when
 * the payment is confirmed: `paid_at` set, payment `paid`) and a manual order
 * link (it runs when the customer confirms). The order's later status doesn't
 * matter: a cancelled or returned order pays too (owner, 2026-12-01).
 */
export function orderChargeableForBacklog(order: BacklogOrder): boolean {
  if (order.isTest === true) return false;
  if (awaitingCustomer(order.metadata)) return false;
  if (order.status === "payment_processing") return false;
  if (order.paymentMethod === "online_payment") {
    const paid = Boolean(order.paidAt) || (PAID_PAYMENT_STATUSES as readonly string[]).includes(order.paymentStatus ?? "");
    if (!paid) return false;
  }
  return true;
}

/** The same rule in SQL, on `orders o` (kept next to the TS rule; the integration test runs both). */
export const BACKLOG_PAID_PAYMENT_STATUSES = PAID_PAYMENT_STATUSES;

export type FeeBacklogWindow = { from: string; to: string };

/**
 * `from` defaults to the production switch-on time; `to` (the switch-off
 * `changed_at`) is required. Both are ISO times; `from` < `to` <= now.
 */
export function parseFeeBacklogWindow(input: { from?: string; to?: string }, now: Date = new Date()): FeeBacklogWindow {
  const read = (value: string | undefined, flag: string) => {
    const time = value ? new Date(value) : null;
    if (!time || Number.isNaN(time.getTime())) throw new Error(`${flag} must be an ISO date-time, e.g. 2026-12-01T10:00:00Z`);
    return time;
  };
  const from = read(input.from ?? FEE_BACKLOG_DEFAULT_FROM, "--from");
  const to = read(input.to, "--to (the switch-off changed_at)");
  if (from.getTime() >= to.getTime()) throw new Error("--from must be before --to");
  if (to.getTime() > now.getTime()) throw new Error("--to is in the future");
  return { from: from.toISOString(), to: to.toISOString() };
}

export type FeeBacklogCounts = { orders: number; entries: number; usdCents: number; inactiveWalletEntries: number };

export type FeeBacklogPlanRow = { status: string; parts: number; fee_cents: number; inactive_parts: number };

const zero = (): FeeBacklogCounts => ({ orders: 0, entries: 0, usdCents: 0, inactiveWalletEntries: 0 });

/** Dry-run totals per order status: counts and cents only, no seller or customer data. */
export function summarizeFeeBacklog(rows: readonly FeeBacklogPlanRow[]): {
  byStatus: Record<string, FeeBacklogCounts>;
  total: FeeBacklogCounts;
} {
  const byStatus: Record<string, FeeBacklogCounts> = {};
  const total = zero();
  for (const row of rows) {
    const bucket = (byStatus[row.status] ??= zero());
    for (const counts of [bucket, total]) {
      counts.orders += 1;
      counts.entries += Number(row.parts);
      counts.usdCents += Number(row.fee_cents);
      counts.inactiveWalletEntries += Number(row.inactive_parts);
    }
  }
  return {
    byStatus: Object.fromEntries(Object.entries(byStatus).sort(([a], [b]) => a.localeCompare(b))),
    total,
  };
}
