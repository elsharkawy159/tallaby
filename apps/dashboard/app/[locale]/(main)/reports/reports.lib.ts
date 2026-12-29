import { getGovernorateLabel, normalizeGovernorate } from "@workspace/lib/shipping";

/**
 * Reports (ROADMAP.md F-15a): pure helpers shared by the report queries, the
 * page and their tests. No server imports here. Money is integer piastres.
 */

/** Aggregates only (counts and sums), cached briefly per seller + store + period. */
export const REPORT_TTL_SECONDS = 300;

// ---------------------------------------------------------------------------
// Rates
// ---------------------------------------------------------------------------

/** part / whole in 0..1, or null when there is nothing to divide by. */
export function rate(part: number, whole: number): number | null {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return null;
  return Math.min(1, Math.max(0, part / whole));
}

/** `"1234.50"`-style DB numbers (or a piastres bigint string) to a safe integer. */
export function toInt(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

/** Order outcome counts, the same rules as the customers page (`orderOutcome`). */
export type OutcomeCounts = { orders: number; delivered: number; refused: number; cancelled: number };

export type OutcomeRates = {
  /** refused ÷ (delivered + refused): of the orders that reached an end on the road. */
  refusalRate: number | null;
  /** cancelled ÷ all orders. */
  cancelRate: number | null;
  /** delivered ÷ (delivered + refused). */
  deliveryRate: number | null;
  /** Orders still on their way (not delivered, refused or cancelled). */
  open: number;
};

export function outcomeRates(c: OutcomeCounts): OutcomeRates {
  const ended = c.delivered + c.refused;
  return {
    refusalRate: rate(c.refused, ended),
    cancelRate: rate(c.cancelled, c.orders),
    deliveryRate: rate(c.delivered, ended),
    open: Math.max(0, c.orders - c.delivered - c.refused - c.cancelled),
  };
}

// ---------------------------------------------------------------------------
// Governorates
// ---------------------------------------------------------------------------

export type GovernorateRawRow = OutcomeCounts & { governorate: string | null };
export type GovernorateRow = OutcomeCounts &
  OutcomeRates & {
    /** Canonical key (`CAIRO`) or `"unknown"` when the address had none we recognise. */
    key: string;
    label: string;
  };

export const UNKNOWN_GOVERNORATE = "unknown";

/**
 * Merges raw `user_addresses.state` groups (typed in Arabic, English or by
 * the geocoder) into canonical governorates, busiest first; unknown last.
 */
export function governorateRows(rows: GovernorateRawRow[], locale: string, unknownLabel: string): GovernorateRow[] {
  const merged = new Map<string, OutcomeCounts>();
  for (const row of rows) {
    const key = normalizeGovernorate(row.governorate) ?? UNKNOWN_GOVERNORATE;
    const acc = merged.get(key) ?? { orders: 0, delivered: 0, refused: 0, cancelled: 0 };
    acc.orders += toInt(row.orders);
    acc.delivered += toInt(row.delivered);
    acc.refused += toInt(row.refused);
    acc.cancelled += toInt(row.cancelled);
    merged.set(key, acc);
  }
  return [...merged.entries()]
    .filter(([, c]) => c.orders > 0)
    .map(([key, c]) => ({
      key,
      label: key === UNKNOWN_GOVERNORATE ? unknownLabel : getGovernorateLabel(key, locale),
      ...c,
      ...outcomeRates(c),
    }))
    .sort((a, b) => {
      if ((a.key === UNKNOWN_GOVERNORATE) !== (b.key === UNKNOWN_GOVERNORATE)) return a.key === UNKNOWN_GOVERNORATE ? 1 : -1;
      return b.orders - a.orders || a.label.localeCompare(b.label);
    });
}

export function sumOutcomes(rows: OutcomeCounts[]): OutcomeCounts {
  return rows.reduce(
    (acc, r) => ({
      orders: acc.orders + r.orders,
      delivered: acc.delivered + r.delivered,
      refused: acc.refused + r.refused,
      cancelled: acc.cancelled + r.cancelled,
    }),
    { orders: 0, delivered: 0, refused: 0, cancelled: 0 },
  );
}

// ---------------------------------------------------------------------------
// Sales by payment method (moved from the removed /financial page, 2026-12-14)
// ---------------------------------------------------------------------------

/** Folds the checkout's payment-method spellings into one key per method. */
export function normalizePaymentMethod(method: string | null | undefined): string {
  // The orders column default is the mistyped `'cash` (older rows have it), so a stray quote never reaches the screen.
  const value = (method ?? "").replace(/'/g, "").trim().toLowerCase();
  if (!value || value === "cash" || value === "cod" || value === "cash_on_delivery") return "cod";
  // Split checkouts are stored as `wallet_<method>`; the wallet paid first.
  if (value.startsWith("wallet")) return "wallet";
  return value;
}

export type PaymentMethodRawRow = { method: string | null; orders: number; revenuePiastres: number };

export type PaymentMethodRow = {
  /** Normalized method key (`cod`, `wallet`, `instapay`, …). */
  key: string;
  orders: number;
  revenuePiastres: number;
  /** Share of the period's revenue, 0..1; null when the period has no revenue. */
  share: number | null;
};

/**
 * Merges raw `orders.payment_method` groups by normalized method, largest
 * revenue first (then most orders, then key). Rows with no orders and no
 * money are dropped, so no sales gives an empty list.
 */
export function paymentMethodRows(raw: { method: string | null; orders: unknown; revenuePiastres: unknown }[]): PaymentMethodRow[] {
  const byMethod = new Map<string, { orders: number; revenuePiastres: number }>();
  for (const r of raw) {
    const orders = toInt(r.orders);
    const revenuePiastres = toInt(r.revenuePiastres);
    if (orders === 0 && revenuePiastres === 0) continue;
    const key = normalizePaymentMethod(r.method);
    const acc = byMethod.get(key) ?? { orders: 0, revenuePiastres: 0 };
    acc.orders += orders;
    acc.revenuePiastres += revenuePiastres;
    byMethod.set(key, acc);
  }
  const total = [...byMethod.values()].reduce((sum, r) => sum + r.revenuePiastres, 0);
  return [...byMethod.entries()]
    .map(([key, r]) => ({ key, ...r, share: rate(r.revenuePiastres, total) }))
    .sort((a, b) => b.revenuePiastres - a.revenuePiastres || b.orders - a.orders || a.key.localeCompare(b.key));
}

// ---------------------------------------------------------------------------
// Funnel
// ---------------------------------------------------------------------------

export const FUNNEL_STEPS = ["views", "checkouts", "orders", "delivered"] as const;
export type FunnelStepKey = (typeof FUNNEL_STEPS)[number];
export type FunnelStep = {
  key: FunnelStepKey;
  value: number;
  /** Of the step before (0..1); null on the first step or when the step before is 0. */
  fromPrevious: number | null;
  /** Of the first step shown (0..1). */
  fromTop: number | null;
};

/**
 * Views (GA4 sessions, null when GA4 is not set up) → checkouts started →
 * orders → delivered. Checkouts are the orders plus the checkouts left
 * without an order, so they never fall below orders. Views come from another
 * system and can trail checkouts; the rates are capped at 100%.
 */
export function funnelSteps(input: {
  views: number | null;
  abandonedCheckouts: number;
  orders: number;
  delivered: number;
}): FunnelStep[] {
  const orders = Math.max(0, toInt(input.orders));
  const values: [FunnelStepKey, number][] = [
    ["checkouts", orders + Math.max(0, toInt(input.abandonedCheckouts))],
    ["orders", orders],
    ["delivered", Math.min(orders, Math.max(0, toInt(input.delivered)))],
  ];
  if (input.views !== null) values.unshift(["views", Math.max(0, toInt(input.views))]);
  const top = values[0]![1];
  return values.map(([key, value], i) => ({
    key,
    value,
    fromPrevious: i === 0 ? null : rate(value, values[i - 1]![1]),
    fromTop: i === 0 ? null : rate(value, top),
  }));
}

/** Average order value in piastres (integer), null without orders. */
export function averageOrderPiastres(revenuePiastres: number, orders: number): number | null {
  return orders > 0 ? Math.round(revenuePiastres / orders) : null;
}
