/**
 * Plan prices shown in the visitor's currency (Growth plan design,
 * docs/superpowers/specs/2026-12-19-growth-plan-localized-pricing-design.md).
 * A hand-set table, not a live conversion. Display only: the wallet is debited
 * the USD price (`planUsdCents`), always in integer cents. Pure.
 */

export type PaidPlanId = "growth" | "pro";
export type PlanInterval = "monthly" | "yearly";
export type PriceCurrency = "EGP" | "USD" | "SAR" | "EUR" | "AED";

/** Monthly price per currency, in whole currency units (499 = 499 EGP). Yearly is 10 x monthly. */
export const PLAN_LOCAL_PRICES: Record<PriceCurrency, Record<PaidPlanId, number>> = {
  EGP: { growth: 499, pro: 1499 },
  USD: { growth: 10, pro: 29 },
  SAR: { growth: 35, pro: 109 },
  EUR: { growth: 9, pro: 27 },
  AED: { growth: 37, pro: 107 },
};

const USD_MONTHLY_CENTS: Record<PaidPlanId, number> = { growth: 1000, pro: 2900 };

/** Yearly costs this many months. */
const YEARLY_MONTHS = 10;

const intervalMultiplier = (interval: PlanInterval) => (interval === "yearly" ? YEARLY_MONTHS : 1);

/** What the store wallet is debited, in US cents. */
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
