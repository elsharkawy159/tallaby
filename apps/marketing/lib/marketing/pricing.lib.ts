import {
  CREDIT_PACK_CREDITS,
  formatEgpApprox,
  CREDIT_PACK_USD_CENTS,
  EMAIL_PACK_EMAILS,
  EMAIL_PACK_USD_CENTS,
  FREE_ORDER_FEE_USD_CENTS,
  GROWTH_MONTHLY_USD_CENTS,
  PRO_MONTHLY_USD_CENTS,
  TOP_UP_MAX_USD_CENTS,
  TOP_UP_MIN_USD_CENTS,
  usdCentsToPiastres,
} from "@workspace/lib/billing";
import { ORDER_GRACE_DAYS_NEW } from "@workspace/lib/billing/order-grace";
import { type PaidPlanId, type PriceCurrency, formatPlanPrice, planLocalPrice } from "@workspace/lib/billing/plan-prices";
import { PLANS, aiCreditsMonthlyShown } from "@workspace/lib/plans";

/**
 * Marketing-site price maths. Every number comes from the billing and plans
 * modules; this file only powers what the pages show. What sellers are charged
 * is computed in `@workspace/lib/orders/platform-fee` and `billing`.
 */

/**
 * Only when the live rate can't be read: the site's "≈" EGP figures use the
 * dashboard's rate (`getMarketingEgpPerUsd`). Top-ups use the live rate at the time.
 */
export const FALLBACK_EGP_PER_USD = 50;

/**
 * A USD amount in EGP the way the dashboard's /wallet shows it (`quoteTopUp`):
 * converted with the rate in 1/10000 EGP, rounded up to the piastre, then down
 * to a whole pound. Under a dollar (the $0.03 order fee) whole pounds would
 * hide the amount, so it keeps the piastres.
 */
export function usdCentsToEgp(usdCents: number, rate: number): number {
  const piastres = usdCentsToPiastres(Math.max(0, usdCents), rate);
  return usdCents < 100 ? piastres / 100 : Math.floor(piastres / 100);
}

/** "1.5", "1,445", "49.85": Latin digits, up to 2 decimals, like /wallet. */
export const formatEgp = (egp: number) => egp.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const PLAN_PRICES = {
  free: { orderFeeCents: FREE_ORDER_FEE_USD_CENTS, aiCredits: aiCreditsMonthlyShown("free"), emails: PLANS.free.emailsMonthly },
  growth: { monthlyCents: GROWTH_MONTHLY_USD_CENTS, aiCredits: aiCreditsMonthlyShown("growth"), emails: PLANS.growth.emailsMonthly },
  pro: { monthlyCents: PRO_MONTHLY_USD_CENTS, aiCredits: aiCreditsMonthlyShown("pro"), emails: PLANS.pro.emailsMonthly },
  emailPack: { emails: EMAIL_PACK_EMAILS, cents: EMAIL_PACK_USD_CENTS },
  creditPack: { credits: CREDIT_PACK_CREDITS, cents: CREDIT_PACK_USD_CENTS },
  topUp: { minCents: TOP_UP_MIN_USD_CENTS, maxCents: TOP_UP_MAX_USD_CENTS },
} as const;

/** Bidi isolates (around prices in Arabic) belong on the page, not in meta descriptions or JSON-LD. */
export const stripBidiIsolates = (text: string) => text.replace(/[\u2066-\u2069]/g, "");

/**
 * A competitor's list price as we read it on its own pages (compare pages,
 * `SEO_PLAN.md` §4.2). `minor` is in the currency's minor unit (cents, piastres,
 * halalas), or basis points for a percentage (200 = 2%). Copy never writes the
 * number: it uses the key as a token (`{shopifyBasic}`), see `priceVarsWith`.
 */
export type CompetitorPrice = {
  minor: number;
  currency: "USD" | "EGP" | "SAR" | "percent";
  per: "order" | "month" | "year" | "sale" | "once";
  source: string;
  /** ISO date the price was read on `source`. */
  checkedOn: string;
};

/** The Saudi riyal's official peg to the US dollar: SAR prices show as ≈ EGP like our own. */
export const SAR_PER_USD = 3.75;

/**
 * Competitors' list prices, each with its source and date (raw notes in
 * `docs/seo-research/04-compare-2026-11-10.md`). Re-read them within 7 days
 * before a comparison goes public (`SEO_PLAN.md` §15 Phase 3).
 */
export const COMPETITOR_PRICES = {
  // EasyOrders (USD): https://www.easyorders.eg/pricing.md and create-ecommerce-store-with-ai.md
  eoOrderFee: { minor: 4, currency: "USD", per: "order", source: "https://www.easyorders.eg/pricing.md", checkedOn: "2026-11-10" },
  eoPro: { minor: 10_000, currency: "USD", per: "month", source: "https://www.easyorders.eg/pricing.md", checkedOn: "2026-11-10" },
  eoActivation: { minor: 500, currency: "USD", per: "once", source: "https://www.easyorders.eg/create-ecommerce-store-with-ai.md", checkedOn: "2026-11-10" },
  // Shopify (USD, monthly billing, as served in Egypt). Its yearly prices differed by location on 2026-11-10, so none are used.
  shopifyBasic: { minor: 2_700, currency: "USD", per: "month", source: "https://www.shopify.com/eg/pricing", checkedOn: "2026-11-10" },
  shopifyGrow: { minor: 7_200, currency: "USD", per: "month", source: "https://www.shopify.com/eg/pricing", checkedOn: "2026-11-10" },
  shopifyAdvanced: { minor: 39_900, currency: "USD", per: "month", source: "https://www.shopify.com/eg/pricing", checkedOn: "2026-11-10" },
  /** Basic's fee on orders paid through a third-party provider (Shopify Payments isn't offered in Egypt). */
  shopifyGatewayFee: { minor: 200, currency: "percent", per: "sale", source: "https://www.shopify.com/eg/pricing", checkedOn: "2026-11-10" },
  // WooCommerce (USD): its own cost estimates.
  wooHostingMin: { minor: 2_500, currency: "USD", per: "month", source: "https://woocommerce.com/pricing/", checkedOn: "2026-11-10" },
  wooHostingMax: { minor: 35_000, currency: "USD", per: "month", source: "https://woocommerce.com/pricing/", checkedOn: "2026-11-10" },
  wooExtMin: { minor: 2_900, currency: "USD", per: "year", source: "https://woocommerce.com/pricing/", checkedOn: "2026-11-10" },
  wooExtMax: { minor: 29_900, currency: "USD", per: "year", source: "https://woocommerce.com/pricing/", checkedOn: "2026-11-10" },
  // ExpandCart (EGP, monthly billing).
  ecStandard: { minor: 59_900, currency: "EGP", per: "month", source: "https://expandcart.com/ar/الاسعار/", checkedOn: "2026-11-10" },
  ecUltimate: { minor: 459_900, currency: "EGP", per: "month", source: "https://expandcart.com/ar/الاسعار/", checkedOn: "2026-11-10" },
  // Salla (SAR, monthly billing): its help center's plan prices.
  sallaPlus: { minor: 9_900, currency: "SAR", per: "month", source: "https://help.salla.sa/article/أسعار-باقات-سلة-على-أجهزة-الهاتف/c4t9zj8cnotfaa1a2opd8n0f", checkedOn: "2026-11-10" },
  sallaPro: { minor: 29_900, currency: "SAR", per: "month", source: "https://help.salla.sa/article/أسعار-باقات-سلة-على-أجهزة-الهاتف/c4t9zj8cnotfaa1a2opd8n0f", checkedOn: "2026-11-10" },
  // Zid Egypt (EGP, monthly billing).
  zidRise: { minor: 112_860, currency: "EGP", per: "month", source: "https://zid.eg/ar/pricing/", checkedOn: "2026-11-10" },
  zidGrowth: { minor: 340_860, currency: "EGP", per: "month", source: "https://zid.eg/ar/pricing/", checkedOn: "2026-11-10" },
} as const satisfies Record<string, CompetitorPrice>;

export type CompetitorPriceKey = keyof typeof COMPETITOR_PRICES;

const TALLABY_PRICE_NAMES = ["orderFee", "growth", "pro", "topUpMin", "topUpMax"] as const;

/** The monthly order count of the compare pages' cost example (copy uses `{costOrders}`, never the number). */
export const COST_EXAMPLE_ORDERS = 500;

/**
 * Prices computed from the ones above for the compare pages' cost example:
 * a month of `COST_EXAMPLE_ORDERS` orders on a per-order plan. USD cents, so
 * they show in the visitor's currency like every other price.
 */
export const VOLUME_PRICE_CENTS = {
  freeAtVolume: COST_EXAMPLE_ORDERS * FREE_ORDER_FEE_USD_CENTS,
  eoAtVolume: COST_EXAMPLE_ORDERS * COMPETITOR_PRICES.eoOrderFee.minor,
} as const;

type VolumePriceName = keyof typeof VOLUME_PRICE_CENTS;

export type PriceName = (typeof TALLABY_PRICE_NAMES)[number] | VolumePriceName | CompetitorPriceKey;

/** The names of the price tokens copy can use: ours, the cost example's, then every competitor price. */
export const PRICE_NAMES: readonly PriceName[] = [
  ...TALLABY_PRICE_NAMES,
  ...(Object.keys(VOLUME_PRICE_CENTS) as VolumePriceName[]),
  ...(Object.keys(COMPETITOR_PRICES) as CompetitorPriceKey[]),
];

/** The ICU values every tallaby.com string with a price takes: `{orderFee}`, `{pro}`, `{topUpMin}`, … */
export type MarketingPriceVars = Record<PriceName, string> & {
  /** Not a price: the days a new Free seller has for a first top-up before every store goes offline (F-84i, `ORDER_GRACE_DAYS_NEW`). */
  days: string;
  /** Not a price: the cost example's orders a month (`COST_EXAMPLE_ORDERS`). */
  costOrders: string;
};

/**
 * Non-price values the copy can use, filled wherever price tokens are:
 * `{days}` is a new seller's trial (`ORDER_GRACE_DAYS_NEW`), never written in the copy.
 * Earlier sellers keep their 7 or 14 days, which the dashboard shows them.
 */
export const COPY_VARS = { days: String(ORDER_GRACE_DAYS_NEW), costOrders: COST_EXAMPLE_ORDERS.toLocaleString("en-US") } as const;

/** A competitor price in USD cents for the visitor-currency formatter, or null when it shows as published (EGP, percent). */
export function competitorPriceUsdCents(price: Pick<CompetitorPrice, "minor" | "currency">): number | null {
  if (price.currency === "USD") return price.minor;
  if (price.currency === "SAR") return Math.round(price.minor / SAR_PER_USD);
  return null;
}

/**
 * An EGP list price or a percentage exactly as the competitor publishes it
 * ("599 جنيه", "2%"): no "≈", it isn't converted. Arabic isolates the number.
 */
export function formatNativeCompetitorPrice(price: Pick<CompetitorPrice, "minor" | "currency">, locale: string): string {
  const ar = !locale.startsWith("en");
  if (price.currency === "percent") {
    const number = `${(price.minor / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
    return ar ? `⁦${number}⁩` : number;
  }
  const whole = price.minor % 100 === 0;
  const number = (price.minor / 100).toLocaleString("en-US", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
  return ar ? `⁦${number}⁩ جنيه` : `${number} EGP`;
}

/**
 * Every price token: our USD prices and competitors' USD and SAR prices through
 * `format` (USD cents in), competitors' EGP prices and percentages as published.
 * `planPrice` formats the paid plans' monthly price (`{growth}`, `{pro}`): the
 * hand-set price table in one currency (`@workspace/lib/billing/plan-prices`);
 * without it they go through `format` like any USD price.
 */
export function priceVarsWith(
  format: (usdCents: number) => string,
  locale = "ar",
  planPrice?: (plan: PaidPlanId) => string,
): MarketingPriceVars {
  const competitors = Object.fromEntries(
    (Object.entries(COMPETITOR_PRICES) as [CompetitorPriceKey, CompetitorPrice][]).map(([key, price]) => {
      const cents = competitorPriceUsdCents(price);
      return [key, cents === null ? formatNativeCompetitorPrice(price, locale) : format(cents)];
    }),
  ) as Record<CompetitorPriceKey, string>;
  return {
    orderFee: format(FREE_ORDER_FEE_USD_CENTS),
    growth: planPrice ? planPrice("growth") : format(GROWTH_MONTHLY_USD_CENTS),
    pro: planPrice ? planPrice("pro") : format(PRO_MONTHLY_USD_CENTS),
    topUpMin: format(TOP_UP_MIN_USD_CENTS),
    topUpMax: format(TOP_UP_MAX_USD_CENTS),
    freeAtVolume: format(VOLUME_PRICE_CENTS.freeAtVolume),
    eoAtVolume: format(VOLUME_PRICE_CENTS.eoAtVolume),
    ...competitors,
    ...COPY_VARS,
  };
}

/**
 * The price tokens in EGP ("≈ 1.62 جنيه" / "≈ 1.62 EGP", `formatEgpApprox` from
 * the billing module, as in the dashboard). For metadata, JSON-LD and the EGP
 * calculators; visible copy follows the visitor's currency (`VisitorPricesProvider`).
 * `isolate: false` drops the bidi isolates for meta descriptions and structured data.
 */
export function marketingPriceVars(rate: number, locale: string, { isolate = true }: { isolate?: boolean } = {}): MarketingPriceVars {
  const vars = priceVarsWith((cents) => formatEgpApprox(cents, rate, locale), locale, (plan) => planMonthlyPrice("EGP", plan, locale));
  if (isolate) return vars;
  return Object.fromEntries(Object.entries(vars).map(([key, value]) => [key, stripBidiIsolates(value)])) as MarketingPriceVars;
}

/**
 * The price tokens for structured data (FAQ JSON-LD): `{growth}` and `{pro}` in
 * USD, the currency the page renders the plan prices in by default and that meta
 * uses (spec 2026-12-19: "JSON-LD and meta use the USD default"); the other
 * tokens as `marketingPriceVars` gives them. No bidi isolates.
 */
export function structuredDataPriceVars(rate: number, locale: string): MarketingPriceVars {
  return {
    ...marketingPriceVars(rate, locale, { isolate: false }),
    growth: stripBidiIsolates(planMonthlyPrice("USD", "growth", locale)),
    pro: stripBidiIsolates(planMonthlyPrice("USD", "pro", locale)),
  };
}

/** A paid plan's monthly price from the hand-set table: "499 EGP", "$10", "⁦499⁩ جنيه". Exact, so no "≈". */
export function planMonthlyPrice(currency: PriceCurrency, plan: PaidPlanId, locale: string): string {
  return formatPlanPrice(currency, planLocalPrice(currency, plan, "monthly"), locale);
}

/** Each token as itself: pass to `t()` so the formatted string keeps `{orderFee}` for `withPrices` to fill on the page. */
export const PRICE_TOKENS: MarketingPriceVars = {
  ...(Object.fromEntries(PRICE_NAMES.map((name) => [name, `{${name}}`])) as Record<PriceName, string>),
  // `{days}` is not a price: filled with its value right away.
  ...COPY_VARS,
};

/** Fills `{orderFee}`-style tokens in a string read with `t.raw` (FAQ arrays and the like), and `{days}` (`COPY_VARS`) always; unknown tokens stay. */
export function fillPriceTokens(text: string, values: Record<string, string>): string {
  const copy: Record<string, string> = COPY_VARS;
  return text.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? copy[key] ?? match);
}

/** Fills only the non-price tokens (`{days}`), leaving price tokens for `withPrices`. */
export function fillCopyTokens(text: string): string {
  return fillPriceTokens(text, {});
}

/** $0.03, $29, $1.50, $1,000: cents only when there are any. Shown only as the plan cards' small USD line (`usdPriceParts`, owner 2026-12-01). */
export function formatUsd(cents: number): string {
  const whole = cents % 100 === 0;
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/**
 * A plan's USD price for the small line above the card's local price (owner,
 * 2026-12-01), as `pricing.plans.usd` values: Arabic reads `cents` under a
 * dollar ("3 سنت") and `dollars` from one ("29 دولار"); English always reads
 * `dollars` after "$" ("$0.03", "$29"). Latin digits, no currency sign.
 */
export function usdPriceParts(cents: number): { unit: "cent" | "dollar"; cents: string; dollars: string } {
  const safe = Math.max(0, Math.round(cents));
  return { unit: safe < 100 ? "cent" : "dollar", cents: formatNumber(safe), dollars: formatUsd(safe).slice(1) };
}

/**
 * The plans' USD prices for search snippets only (`meta.home`/`meta.pricing`
 * descriptions, `{orderFeeUsd}` and `{proUsd}`): what a seller is billed, so the
 * snippet doesn't change with the daily rate. Pages keep showing ≈ EGP.
 */
export function metaUsdPriceVars(locale: string): { orderFeeUsd: string; growthUsd: string; proUsd: string } {
  const usd = (cents: number) => (locale === "ar" ? `${formatUsd(cents).slice(1)} دولار` : formatUsd(cents));
  return { orderFeeUsd: usd(FREE_ORDER_FEE_USD_CENTS), growthUsd: usd(GROWTH_MONTHLY_USD_CENTS), proUsd: usd(PRO_MONTHLY_USD_CENTS) };
}

/** Orders a month from which Growth costs less than Free's order fees. */
export function growthBreakEvenOrders(): number {
  return Math.ceil(GROWTH_MONTHLY_USD_CENTS / FREE_ORDER_FEE_USD_CENTS);
}

/** The Growth break-even as copy shows it: rounded up to the next 50 (334 → 350). */
export function growthBreakEvenOrdersShown(): number {
  return Math.ceil(growthBreakEvenOrders() / 50) * 50;
}

/** Orders a month from which Pro costs less than Free's order fees. */
export function proBreakEvenOrders(): number {
  return Math.ceil(PRO_MONTHLY_USD_CENTS / FREE_ORDER_FEE_USD_CENTS);
}

/** The break-even as marketing copy shows it: rounded up to a clean hundred (967 → 1,000). */
export function proBreakEvenOrdersShown(): number {
  return Math.ceil(proBreakEvenOrders() / 100) * 100;
}

export type PlanEstimateInput = { orders: number };

export type PlanEstimate = {
  freeCents: number;
  growthCents: number;
  proCents: number;
  /** Free or Growth: Pro has the same features as Growth at a higher price, so it is never the cheaper one. */
  cheaper: "free" | "growth" | "same";
  /** The monthly difference between Free and Growth, always positive or zero. */
  savingCents: number;
};

const cheaperOf = (free: number, growth: number): PlanEstimate["cheaper"] => (free === growth ? "same" : free < growth ? "free" : "growth");

/** A month on each plan from the orders alone, before any apps or extra packs: those prices live in the dashboard. */
export function estimatePlans({ orders }: PlanEstimateInput): PlanEstimate {
  const count = Math.max(0, Math.floor(orders));
  const freeCents = count * FREE_ORDER_FEE_USD_CENTS;
  const growthCents = GROWTH_MONTHLY_USD_CENTS;
  return {
    freeCents,
    growthCents,
    proCents: PRO_MONTHLY_USD_CENTS,
    cheaper: cheaperOf(freeCents, growthCents),
    savingCents: Math.abs(freeCents - growthCents),
  };
}

export type LocalPlanEstimate = { free: number; growth: number; pro: number; cheaper: PlanEstimate["cheaper"]; saving: number };

/**
 * The fee estimator's month in one price currency: Growth and Pro at the
 * hand-set price (what the cards show), Free's order fees converted at `rate`
 * (USD→currency; EGP with the wallet's rounding). Amounts in whole currency
 * units, up to 2 decimals.
 */
export function estimatePlansLocal({ orders, currency, rate }: PlanEstimateInput & { currency: PriceCurrency; rate: number }): LocalPlanEstimate {
  const { freeCents } = estimatePlans({ orders });
  const free = currency === "EGP" ? usdCentsToEgp(freeCents, rate) : Math.round((freeCents / 100) * rate * 100) / 100;
  const growth = planLocalPrice(currency, "growth", "monthly");
  return {
    free,
    growth,
    pro: planLocalPrice(currency, "pro", "monthly"),
    cheaper: cheaperOf(free, growth),
    saving: Math.round(Math.abs(free - growth) * 100) / 100,
  };
}

/** The old flat fee. Only the blog's price calculator below still uses it. */
export const FLAT_FEE_EGP = 5;

export function orderFee(orderValue: number): number {
  return orderValue > 0 ? FLAT_FEE_EGP : 0;
}

/**
 * Suggested retail price from the blog calculator: cost plus margin plus the
 * fee, rounded up to the next price ending in 9 (437 → 439, 440 → 449).
 */
export function suggestedPrice(input: { unitCost: number; packaging: number; shipping: number; marginPct: number }) {
  const clamp = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0);
  const cost = clamp(input.unitCost) + clamp(input.packaging) + clamp(input.shipping);
  const beforeFee = cost * (1 + clamp(input.marginPct) / 100);
  let price = Math.ceil((beforeFee + FLAT_FEE_EGP) / 10) * 10 - 1;
  if (price < 1) price = 0;
  const fee = orderFee(price);
  return { price, cost, fee, profit: price - cost - fee };
}

export const formatNumber = (n: number) => Math.round(n).toLocaleString("en-US");
