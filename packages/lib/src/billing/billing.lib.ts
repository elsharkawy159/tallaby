/**
 * Prices and money maths for the store wallet, plans and AI credits (ROADMAP.md
 * F-55, F-56, F-57). The wallet is EGP since 0217 (docs/plans/egp-pricing.md): every
 * charge is in piastres (`egp-prices.lib.ts`). The US-cent helpers below are LEGACY
 * conversions: history (orders, installs and top-ups priced in USD), competitor prices on
 * tallaby.com and Admin AI-cost estimates. Pure and integer-based: piastres, US cents, and
 * rates in 1/10000 of an EGP, so no float ever touches a balance.
 */

import { hasFeature, resolvePlanId, type PlanFeatures, type PlanId } from "../plans";
import { intervalMonths, type PlanInterval } from "./plan-prices.lib";

export {
  BASIC_MONTHLY_PIASTRES,
  CREDIT_PACK_PIASTRES,
  CUSTOMER_NOTIFICATIONS_ORDER_STATUS_PIASTRES,
  EMAIL_PACK_PIASTRES,
  FREE_ORDER_FEE_PIASTRES,
  PRO_MONTHLY_PIASTRES,
  REFERRAL_QUALIFYING_TOP_UP_PIASTRES,
  REMOVE_BRANDING_APP_PIASTRES,
  TOP_UP_MAX_PIASTRES,
  TOP_UP_MIN_PIASTRES,
  TOP_UP_PRESETS_PIASTRES,
  WHATSAPP_ORDER_STATUS_PIASTRES,
} from "./egp-prices.lib";

export const CREDIT_PACK_CREDITS = 100;
/** Extra campaign emails from the wallet (owner, 2026-11-04). */
export const EMAIL_PACK_EMAILS = 1000;
/** Days a Pro seller keeps Pro after a renewal the wallet couldn't pay. */
export const PLAN_GRACE_DAYS = 3;

export type BillingState = {
  /** Billing is on (`billing_settings.billing_live`, 0217): order lock, plan and app charges, AI credits, email limits. */
  billingLive: boolean;
  /**
   * EGP per USD the one-way wallet conversion used (`billing_settings.egp_conversion_rate`, 0217); null until it ran.
   * The only rate that converts a legacy USD amount (an order's `feeUsdCents`, an install's `price_usd_cents`).
   */
  egpConversionRate: number | null;
  /** EGP per USD: the Admin override, else the latest fetch. Null before the first fetch. Admin AI-cost estimates and marketing only. */
  marketRate: number | null;
  /** When the latest market rate was fetched. */
  rateFetchedAt: string | null;
};

const rateUnits = (rate: number) => Math.round(rate * 10_000);

/** US cents at this rate, in piastres. Rounds up, so a fee estimate never falls short. */
export function usdCentsToPiastres(usdCents: number, rate: number): number {
  return Math.ceil((usdCents * rateUnits(rate)) / 10_000);
}

/**
 * A legacy USD amount (US cents) in piastres at the conversion rate, rounded up to a whole piastre
 * (cents x rate = piastres). `rate` is `egp_conversion_rate`, a numeric(12,4) string or number. Null
 * when the rate is missing or not positive: the caller then leaves the amount for a later run.
 */
export function legacyUsdCentsToPiastres(usdCents: number, rate: number | string | null | undefined): number | null {
  const value = rate == null ? Number.NaN : Number(rate);
  if (!Number.isFinite(value) || value <= 0) return null;
  return usdCentsToPiastres(usdCents, value);
}

/**
 * A USD amount in whole EGP for display: rounded up to the piastre, then down to a whole
 * pound (1471.57 EGP is 1471 EGP). Under a dollar (the $0.03 order fee) whole pounds would hide the amount,
 * so it keeps the piastres. Display only: nothing is charged from this figure.
 */
export function usdCentsToApproxEgp(usdCents: number, rate: number): number {
  const cents = Math.abs(Math.round(usdCents));
  const piastres = usdCentsToPiastres(cents, rate);
  const egp = cents < 100 ? piastres / 100 : Math.floor(piastres / 100);
  return usdCents < 0 && egp !== 0 ? -egp : egp;
}

/**
 * The largest USD amount tallaby.com shows converted to EGP ($1,000). Every
 * competitor price must stay at or below it (a test in the marketing app's
 * `pricing.lib.test.ts` checks the price tokens).
 */
export const MARKETING_MAX_SHOWN_USD_CENTS = 100_000;

/**
 * True when tallaby.com would show a different EGP figure at `next` than at
 * `previous` for some whole-cent USD amount up to `maxUsdCents`, with the
 * rounding every marketing price uses (`usdCentsToApproxEgp`, the same as the
 * ecommerce app's `usdCentsToEgp`). Each figure depends only on the rate in
 * 1/10000 EGP, so an equal rate at that precision never changes a figure.
 * Display only: it decides cache invalidation, never a charge.
 */
export function marketingEgpFiguresChanged(
  previous: number | null,
  next: number | null,
  maxUsdCents: number = MARKETING_MAX_SHOWN_USD_CENTS,
): boolean {
  if (previous === null || next === null) return previous !== next;
  if (rateUnits(previous) === rateUnits(next)) return false;
  for (let cents = 1; cents <= maxUsdCents; cents += 1) {
    if (usdCentsToApproxEgp(cents, previous) !== usdCentsToApproxEgp(cents, next)) return true;
  }
  return false;
}

/**
 * Every price a seller sees is in EGP (owner, 2026-11-09, for Paymob): a USD
 * amount at the live rate, with "≈" in front. "≈ 1.62 جنيه", "≈ 1,563 EGP".
 * Latin digits, en-US grouping, 2 decimals under a dollar. In Arabic only the
 * number sits in a left-to-right isolate, so a minus or a decimal never flips
 * and "≈" stays to the right of the number. Zero is "0 جنيه", with no "≈".
 */
export function formatEgpApprox(usdCents: number, rate: number, locale: string): string {
  const egp = usdCentsToApproxEgp(usdCents, rate);
  const small = Math.abs(Math.round(usdCents)) < 100 && egp !== 0;
  const number = egp.toLocaleString("en-US", { minimumFractionDigits: small ? 2 : 0, maximumFractionDigits: small ? 2 : 0 });
  const approx = egp === 0 ? "" : "≈ ";
  return locale.startsWith("ar") ? `${approx}\u2066${number}\u2069 جنيه` : `${approx}${number} EGP`;
}

/**
 * "Has a positive-balance ledger entry" for the activation tests, as a SQL condition on a
 * `wallet_transactions` alias (raw SQL, no user input). USD history counts, and so does anything
 * written since the USD switch (`usd_live_at`: the conversion's opening entry and every EGP entry
 * after it). An EGP entry from before the USD switch doesn't: an old EGP gift spent before then never
 * activated anyone (owner, 2026-11-06). No `usd_live_at` (a database that never ran USD): every entry counts.
 */
export function positiveBalanceEntrySql(alias: string): string {
  return `(${alias}.balance_after > 0 AND (${alias}.currency = 'USD' OR ${alias}.created_at >= coalesce((SELECT b.usd_live_at FROM billing_settings b WHERE b.id), '-infinity'::timestamptz)))`;
}

/** Integer minor units as the 2-decimal string the ledger stores. */
export function minorToAmount(minor: number): string {
  return (minor / 100).toFixed(2);
}

/** Sanity range for a fetched or typed EGP-per-USD rate. */
/**
 * Where the market rate comes from. With a key: ExchangeRate-API's keyed endpoint.
 * Without one: its open endpoint, whose terms require a visible attribution link.
 */
export function exchangeRateSource(apiKey?: string): { url: string; source: string } {
  const key = apiKey?.trim();
  return key
    ? { url: `https://v6.exchangerate-api.com/v6/${encodeURIComponent(key)}/latest/USD`, source: "exchangerate-api.com" }
    : { url: "https://open.er-api.com/v6/latest/USD", source: "open.er-api.com" };
}

/** EGP per USD from either endpoint's response, or null if it isn't a usable answer. */
export function egpRateFromResponse(body: unknown): number | null {
  const data = body as { result?: string; rates?: { EGP?: unknown }; conversion_rates?: { EGP?: unknown } } | null;
  const rate = Number(data?.conversion_rates?.EGP ?? data?.rates?.EGP);
  return data?.result === "success" && isPlausibleRate(rate) ? rate : null;
}

/**
 * USD→X rates for the given ISO codes from either endpoint's response (both
 * list every currency), keeping only the ones that pass a loose sanity check
 * (finite, 0.1 to 100,000 per dollar: KWD ≈ 0.3, IQD ≈ 1,300). An unusable
 * answer gives {}. For tallaby.com's local-currency prices only; the billing
 * rate stays `egpRateFromResponse`.
 */
export function usdRatesFromResponse(body: unknown, codes: readonly string[]): Record<string, number> {
  const data = body as { result?: string; rates?: unknown; conversion_rates?: unknown } | null;
  if (data?.result !== "success") return {};
  const table = (data.conversion_rates ?? data.rates) as Record<string, unknown> | null | undefined;
  if (!table || typeof table !== "object") return {};
  const out: Record<string, number> = {};
  for (const code of codes) {
    const value = table[code];
    const rate = typeof value === "number" || typeof value === "string" ? Number(value) : Number.NaN;
    if (Number.isFinite(rate) && rate >= 0.1 && rate <= 100_000) out[code] = rate;
  }
  return out;
}

export function isPlausibleRate(rate: number): boolean {
  return Number.isFinite(rate) && rate >= 10 && rate <= 500;
}

/** Cairo calendar month, e.g. "2026-11". AI credits no longer reset on it (weekly since 2026-12-19: `cairoWeekKey`). */
export function cairoMonthKey(at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit" }).format(at);
  return parts.slice(0, 7);
}

const CAIRO_PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: "Africa/Cairo",
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  weekday: "short",
});
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_MS = 86_400_000;

/** The Cairo wall clock of an instant, read as if it were UTC, plus its weekday (0 = Sunday). */
function cairoWallClock(at: Date): { wall: number; weekday: number } {
  const parts = Object.fromEntries(CAIRO_PARTS.formatToParts(at).map((part) => [part.type, part.value]));
  const wall = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  return { wall, weekday: WEEKDAYS.indexOf(parts.weekday!) };
}

/** The Cairo date (as a UTC midnight) of the Saturday that starts the week holding `at`. */
function cairoWeekStartDay(at: Date): number {
  const { wall, weekday } = cairoWallClock(at);
  const day = wall - (wall % DAY_MS);
  return day - ((weekday + 1) % 7) * DAY_MS;
}

/** The instant of 00:00 Cairo on a Cairo date given as a UTC midnight. DST-aware (Egypt never changes clocks at midnight on a Saturday, and the 1st of a month always has one 00:00). */
export function cairoMidnight(day: number): Date {
  let instant = day - 2 * 3_600_000;
  for (let i = 0; i < 2; i++) {
    const offset = cairoWallClock(new Date(instant)).wall - instant;
    instant = day - offset;
  }
  return new Date(instant);
}

/**
 * The Cairo week holding `at`, for weekly AI credits: a week runs from Saturday 00:00
 * Cairo to the next Saturday 00:00 Cairo. The key is `w` plus the date of that
 * Saturday, e.g. "w2026-12-19": unique per week across years (no ISO week-numbering
 * edge cases) and never equal to the old monthly keys ("2026-12", a renewal date).
 */
export function cairoWeekKey(at: Date = new Date()): string {
  return `w${new Date(cairoWeekStartDay(at)).toISOString().slice(0, 10)}`;
}

/** When the weekly AI credits next reset: the next Saturday 00:00 Cairo strictly after `at` (an instant exactly at it belongs to the new week). */
export function nextWeekResetAt(at: Date = new Date()): Date {
  return cairoMidnight(cairoWeekStartDay(at) + 7 * DAY_MS);
}

export type PlanDates = {
  plan?: string | null;
  planExpiresAt?: string | Date | null;
  planGraceUntil?: string | Date | null;
  planInterval?: PlanInterval | null;
};

/**
 * The plan that applies right now. The dates decide, not only the column, so a
 * lapsed seller stops counting as paid even before the renewal job runs. No end
 * date means the plan never lapses (an open-ended Admin grant). `souqActivatedSellerSql`
 * (souq/souq-sql.server.ts) repeats this rule in SQL: change both together.
 */
export function effectivePlanId(seller: PlanDates & { plan?: string | null }, at: Date = new Date()): PlanId {
  const plan = resolvePlanId(seller.plan);
  if (plan === "free") return "free";
  const ends = [seller.planExpiresAt, seller.planGraceUntil]
    .filter((value) => value != null)
    .map((value) => new Date(value as string | Date).getTime());
  if (ends.length === 0) return plan;
  return Math.max(...ends) > at.getTime() ? plan : "free";
}

/**
 * When the plan locks of F-204 start. A key, webhook or Google Sheets connection
 * made before this keeps working on any plan. It must be ON OR AFTER the day the
 * locks are deployed: an earlier date stops what sellers made until the deploy.
 */
export const PLAN_LOCKS_FROM = "2027-02-01T00:00:00+02:00";

/**
 * Whether the seller may use a feature right now. `createdAt`: the age of the
 * thing being used, for what is kept from before the locks; leave it out when
 * something new is made. Pass the store OWNER's plan, never a staff member's.
 */
export function planAllows(
  seller: PlanDates | null | undefined,
  feature: keyof PlanFeatures,
  { createdAt, at = new Date() }: { createdAt?: string | Date | null; at?: Date } = {},
): boolean {
  if (createdAt != null && new Date(createdAt).getTime() < Date.parse(PLAN_LOCKS_FROM)) return true;
  return seller ? hasFeature(effectivePlanId(seller, at), feature) : false;
}

/** Whether a paid plan (Basic or Pro) applies right now. */
export function isPaidActive(seller: PlanDates, at: Date = new Date()): boolean {
  return effectivePlanId(seller, at) !== "free";
}

/** Calendar months after a date, keeping the end of the month sensible (31 January + 1 is 28 February). */
export function addMonths(from: Date, months: number): Date {
  const next = new Date(from);
  const day = next.getUTCDate();
  next.setUTCMonth(next.getUTCMonth() + months);
  if (next.getUTCDate() !== day) next.setUTCDate(0);
  return next;
}

/** One calendar month after a date. */
export const addOneMonth = (from: Date): Date => addMonths(from, 1);

/** The end of a billing period that starts at `from`. */
export const addPeriod = (from: Date, interval: PlanInterval): Date => addMonths(from, intervalMonths(interval));
