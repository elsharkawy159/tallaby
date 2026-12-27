import { legacyUsdCentsToPiastres, minorToAmount } from "./billing.lib";

/**
 * How a store app is priced and what each charge claims (ROADMAP.md F-47;
 * docs/superpowers/specs/2026-11-03-apps-marketplace-design.md). Pure and
 * integer-based. The price a seller pays is `piastres` (EGP, since 0217); `usdCents`
 * is the legacy USD price that the manifests and old installs still carry, and
 * converts only through `appPricePiastres`. A new model adds a member to the
 * union, and the switch below stops compiling until it handles it.
 */

export const APP_USAGE_UNITS = ["action", "message", "minute", "hour", "day"] as const;
export type AppUsageUnit = (typeof APP_USAGE_UNITS)[number];

export type AppPricing =
  | { model: "free" }
  | { model: "one_time"; usdCents: number; piastres?: number }
  | { model: "monthly"; usdCents: number; piastres?: number }
  | { model: "per_order"; usdCents: number; piastres?: number }
  | { model: "usage"; usdCents: number; piastres?: number; unit: AppUsageUnit };

export type AppPricingModel = AppPricing["model"];
export type PaidAppPricing = Exclude<AppPricing, { model: "free" }>;

/** The most one usage event may bill at once, as a guard against a caller's bad quantity. */
export const MAX_APP_USAGE_QUANTITY = 10_000;
/** Usage event ids are the caller's; they end up in the ledger's claim. */
const USAGE_EVENT_ID_RE = /^[\w.:-]{1,120}$/;

export function isPaidAppPricing(pricing: AppPricing): pricing is PaidAppPricing {
  return pricing.model !== "free";
}

export function isValidAppPricing(pricing: AppPricing): boolean {
  if (!isPaidAppPricing(pricing)) return true;
  if (!Number.isInteger(pricing.usdCents) || pricing.usdCents <= 0) return false;
  if (pricing.piastres !== undefined && (!Number.isInteger(pricing.piastres) || pricing.piastres <= 0)) return false;
  return pricing.model !== "usage" || APP_USAGE_UNITS.includes(pricing.unit);
}

/** Whether a usage event's id and quantity may be billed. */
export function isValidAppUsageEvent(eventId: string, quantity: number): boolean {
  return USAGE_EVENT_ID_RE.test(eventId) && Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_APP_USAGE_QUANTITY;
}

/** The signed ledger amount for a charge of `piastres` (times the quantity), as the 2-decimal EGP string the wallet takes. */
export function appChargeAmount(piastres: number, quantity = 1): string {
  return `-${minorToAmount(piastres * quantity)}`;
}

/** Rounds up to a whole 50 piastres (half a pound): the rule for a converted app price. */
export function roundUpToHalfPound(piastres: number): number {
  return Math.ceil(piastres / 50) * 50;
}

/**
 * What a paid app costs in piastres: its own EGP price, else a legacy USD
 * price converted at `egp_conversion_rate` and rounded up to a whole 50
 * piastres (matches `billing_switch_to_egp`, 0217). Null when it has no EGP
 * price and there is no conversion rate: the caller must not charge it.
 */
export function appPricePiastres(pricing: PaidAppPricing, conversionRate: number | null): number | null {
  if (pricing.piastres !== undefined) return pricing.piastres;
  const converted = legacyUsdCentsToPiastres(pricing.usdCents, conversionRate);
  return converted === null ? null : roundUpToHalfPound(converted);
}

/**
 * The price one install row is charged: its `price_piastres`, else (a row from before the
 * conversion that it did not fill) its `price_usd_cents` converted like `appPricePiastres`. Null as there.
 */
export function installPricePiastres(
  install: { pricePiastres: number | null; priceUsdCents: number },
  conversionRate: number | null,
): number | null {
  if (install.pricePiastres !== null && install.pricePiastres > 0) return install.pricePiastres;
  const converted = legacyUsdCentsToPiastres(install.priceUsdCents, conversionRate);
  return converted === null ? null : roundUpToHalfPound(converted);
}

/** What one charge is for; its claim makes it happen once. */
export type AppCharge =
  | { model: "one_time" }
  | { model: "monthly"; periodStart: Date }
  | { model: "per_order"; orderId: string }
  | { model: "usage"; eventId: string };

/**
 * The wallet claim (`reference_id`) for a charge. It keys on store and app, not
 * the install row, so reinstalling can't charge a bought app or a billed order twice.
 */
export function appChargeReference(storeId: string, appKey: string, charge: AppCharge): string {
  const base = `${storeId}:${appKey}`;
  switch (charge.model) {
    case "one_time":
      return base;
    case "monthly":
      return `${base}:${charge.periodStart.toISOString()}`;
    case "per_order":
      return `${base}:order:${charge.orderId}`;
    case "usage":
      return `${base}:usage:${charge.eventId}`;
  }
}
