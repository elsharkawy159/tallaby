/**
 * Plan prices (Basic plan design,
 * docs/superpowers/specs/2026-12-19-growth-plan-localized-pricing-design.md;
 * EGP pricing, docs/plans/egp-pricing.md). EGP is the price: Basic EGP 499 and
 * Pro EGP 1,499 a month, yearly = 10 months, held in integer piastres
 * (`planPiastres`). The USD, SAR, EUR and AED table below is the old hand-set
 * display table and the USD wallet's price (`planUsdCents`); both stay only
 * until the EGP-only switch (tasks A2 and C of the plan) removes them. Pure.
 */

export type PaidPlanId = "basic" | "pro";
export type PlanInterval = "monthly" | "yearly";
export type PriceCurrency = "EGP" | "USD" | "SAR" | "EUR" | "AED";

/** Monthly price in piastres (1 EGP = 100): Basic EGP 499, Pro EGP 1,499 (owner, 2026-12-22). */
export const PLAN_MONTHLY_PIASTRES: Record<PaidPlanId, number> = { basic: 49_900, pro: 149_900 };

/**
 * Monthly price per currency, in whole currency units (499 = 499 EGP). Yearly is 10 x monthly.
 * EGP comes from `PLAN_MONTHLY_PIASTRES`. The other currencies are DEPRECATED
 * display prices: tallaby.com shows EGP only after the EGP switch (docs/plans/egp-pricing.md task C removes them).
 */
export const PLAN_LOCAL_PRICES: Record<PriceCurrency, Record<PaidPlanId, number>> = {
  EGP: { basic: PLAN_MONTHLY_PIASTRES.basic / 100, pro: PLAN_MONTHLY_PIASTRES.pro / 100 },
  USD: { basic: 10, pro: 29 },
  SAR: { basic: 35, pro: 109 },
  EUR: { basic: 9, pro: 27 },
  AED: { basic: 37, pro: 107 },
};

/** Deprecated: The USD wallet's plan price; goes with the USD wallet (docs/plans/egp-pricing.md task C). */
const USD_MONTHLY_CENTS: Record<PaidPlanId, number> = { basic: 1000, pro: 2900 };

/** Yearly costs this many months. */
const YEARLY_MONTHS = 10;

const intervalMultiplier = (interval: PlanInterval) => (interval === "yearly" ? YEARLY_MONTHS : 1);

/** What the plan costs in piastres for the interval: monthly, or 10 x monthly for a year. */
export function planPiastres(plan: PaidPlanId, interval: PlanInterval): number {
  return PLAN_MONTHLY_PIASTRES[plan] * intervalMultiplier(interval);
}

/**
 * The yearly price shown as a monthly figure ("about EGP 416 a month" for Basic):
 * the yearly price over 12, rounded to a whole pound, in piastres. Display only.
 */
export function yearlyMonthlyEquivalentPiastres(plan: PaidPlanId): number {
  return Math.round(planPiastres(plan, "yearly") / 12 / 100) * 100;
}

/** Deprecated: What the USD store wallet is debited, in US cents; goes with the USD wallet. */
export function planUsdCents(plan: PaidPlanId, interval: PlanInterval): number {
  return USD_MONTHLY_CENTS[plan] * intervalMultiplier(interval);
}

/** The price shown in a currency, in whole units of that currency (table value x months). */
export function planLocalPrice(currency: PriceCurrency, plan: PaidPlanId, interval: PlanInterval): number {
  return PLAN_LOCAL_PRICES[currency][plan] * intervalMultiplier(interval);
}

const EUROZONE = new Set([
  "AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK",
]);

/** The currency to show a visitor from this country. Unknown or unlisted: USD. */
export function currencyForCountry(countryCode: string | null | undefined): PriceCurrency {
  const code = countryCode?.trim().toUpperCase();
  if (!code) return "USD";
  if (code === "EG") return "EGP";
  if (code === "SA") return "SAR";
  if (code === "AE") return "AED";
  if (EUROZONE.has(code)) return "EUR";
  return "USD";
}

const AR_NAMES: Record<PriceCurrency, string> = {
  EGP: "جنيه",
  USD: "دولار",
  SAR: "ريال",
  EUR: "يورو",
  AED: "درهم",
};

/**
 * "499 EGP", "$29", "9 EUR" (en) or "499 جنيه" (ar). Latin digits and en-US
 * grouping in both languages, like the rest of the marketing site; in Arabic the
 * number sits in a left-to-right isolate so it never flips. `amount` is a whole
 * number of currency units, as `planLocalPrice` returns.
 */
export function formatPlanPrice(currency: PriceCurrency, amount: number, locale: string): string {
  const number = amount.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (locale.startsWith("ar")) return `⁦${number}⁩ ${AR_NAMES[currency]}`;
  if (currency === "USD") return `$${number}`;
  if (currency === "EUR") return `€${number}`;
  return `${number} ${currency}`;
}
