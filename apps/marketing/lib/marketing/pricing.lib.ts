import {
  BASIC_MONTHLY_PIASTRES,
  CREDIT_PACK_CREDITS,
  CREDIT_PACK_PIASTRES,
  EMAIL_PACK_EMAILS,
  EMAIL_PACK_PIASTRES,
  FREE_ORDER_FEE_PIASTRES,
  PRO_MONTHLY_PIASTRES,
  TOP_UP_MAX_PIASTRES,
  TOP_UP_MIN_PIASTRES,
  formatEgpApprox,
} from "@workspace/lib/billing";
import { ORDER_GRACE_DAYS_NEW } from "@workspace/lib/billing/order-grace";
import { PLANS, aiCreditsMonthlyShown } from "@workspace/lib/plans";

/**
 * Marketing-site price maths. Every number comes from the billing and plans
 * modules; this file only powers what the pages show. What sellers are charged
 * is computed in `@workspace/lib/orders/platform-fee` and `billing`.
 *
 * Our prices are EGP only (owner, 2026-12-22, docs/plans/egp-pricing.md): exact,
 * in integer piastres, never converted. The only conversion left is a
 * competitor's USD or SAR price, shown as "≈ EGP" at the market rate.
 */

/**
 * Only when the live rate can't be read: the "≈" EGP figures of competitors'
 * USD prices use the dashboard's rate (`getMarketingEgpPerUsd`).
 */
export const FALLBACK_EGP_PER_USD = 50;

/** "1.5", "1,445", "49.85": Latin digits, up to 2 decimals. */
export const formatEgp = (egp: number) => egp.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/**
 * Our own price in piastres as the pages show it: "499 EGP" / "⁦499⁩ جنيه".
 * Exact, so no "≈". In Arabic only the number sits in a left-to-right isolate.
 */
export function formatEgpPrice(piastres: number, locale: string): string {
  const number = formatEgp(Math.max(0, piastres) / 100);
  return locale.startsWith("en") ? `${number} EGP` : `⁦${number}⁩ جنيه`;
}

export const PLAN_PRICES = {
  free: { orderFeePiastres: FREE_ORDER_FEE_PIASTRES, aiCredits: aiCreditsMonthlyShown("free"), emails: PLANS.free.emailsMonthly },
  basic: { monthlyPiastres: BASIC_MONTHLY_PIASTRES, aiCredits: aiCreditsMonthlyShown("basic"), emails: PLANS.basic.emailsMonthly },
  pro: { monthlyPiastres: PRO_MONTHLY_PIASTRES, aiCredits: aiCreditsMonthlyShown("pro"), emails: PLANS.pro.emailsMonthly },
  emailPack: { emails: EMAIL_PACK_EMAILS, piastres: EMAIL_PACK_PIASTRES },
  creditPack: { credits: CREDIT_PACK_CREDITS, piastres: CREDIT_PACK_PIASTRES },
  topUp: { minPiastres: TOP_UP_MIN_PIASTRES, maxPiastres: TOP_UP_MAX_PIASTRES },
} as const;

/** What `VisitorPricesProvider` needs: the locale and the EGP-per-USD rate for competitors' prices. */
export type MarketingPriceTable = { locale: string; rate: number };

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
  eoOrderFee: { minor: 4, currency: "USD", per: "order", source: "https://www.easyorders.eg/pricing.md", checkedOn: "2027-01-01" },
  eoPro: { minor: 10_000, currency: "USD", per: "month", source: "https://www.easyorders.eg/pricing.md", checkedOn: "2027-01-01" },
  eoActivation: { minor: 500, currency: "USD", per: "once", source: "https://www.easyorders.eg/en/create-ecommerce-store-with-ai", checkedOn: "2027-01-01" },
  // Shopify (USD, monthly billing, as served in Egypt). Its yearly prices differed by location on 2026-11-10, so none are used.
  shopifyBasic: { minor: 2_700, currency: "USD", per: "month", source: "https://www.shopify.com/eg/pricing", checkedOn: "2026-11-10" },
  shopifyGrow: { minor: 7_200, currency: "USD", per: "month", source: "https://www.shopify.com/eg/pricing", checkedOn: "2026-11-10" },
  shopifyAdvanced: { minor: 39_900, currency: "USD", per: "month", source: "https://www.shopify.com/eg/pricing", checkedOn: "2026-11-10" },
  /** Basic's fee on orders paid through a third-party provider (Shopify Payments isn't offered in Egypt). */
  shopifyGatewayFee: { minor: 200, currency: "percent", per: "sale", source: "https://www.shopify.com/eg/pricing", checkedOn: "2026-11-10" },
  // WooCommerce (USD): its own cost estimates.
  wooHostingMin: { minor: 2_500, currency: "USD", per: "month", source: "https://woocommerce.com/pricing/", checkedOn: "2027-01-01" },
  wooHostingMax: { minor: 35_000, currency: "USD", per: "month", source: "https://woocommerce.com/pricing/", checkedOn: "2027-01-01" },
  wooExtMin: { minor: 2_900, currency: "USD", per: "year", source: "https://woocommerce.com/pricing/", checkedOn: "2027-01-01" },
  wooExtMax: { minor: 29_900, currency: "USD", per: "year", source: "https://woocommerce.com/pricing/", checkedOn: "2027-01-01" },
  // ExpandCart (EGP, monthly billing).
  ecStandard: { minor: 59_900, currency: "EGP", per: "month", source: "https://expandcart.com/ar/الاسعار/", checkedOn: "2027-01-01" },
  ecUltimate: { minor: 459_900, currency: "EGP", per: "month", source: "https://expandcart.com/ar/الاسعار/", checkedOn: "2027-01-01" },
  // Salla (SAR, monthly billing).
  sallaPlus: { minor: 9_900, currency: "SAR", per: "month", source: "https://salla.com/ar-sa/plans", checkedOn: "2027-01-01" },
  sallaPro: { minor: 29_900, currency: "SAR", per: "month", source: "https://salla.com/ar-sa/plans", checkedOn: "2027-01-01" },
  // Zid Egypt (EGP, monthly billing).
  zidRise: { minor: 112_860, currency: "EGP", per: "month", source: "https://zid.eg/ar/pricing/", checkedOn: "2027-01-01" },
  zidGrowth: { minor: 340_860, currency: "EGP", per: "month", source: "https://zid.eg/ar/pricing/", checkedOn: "2027-01-01" },
  // Read 2027-01-01 from Egypt (docs/seo-research/07-alternatives-2027-01-01.md). Wix shows the monthly share of a yearly payment.
  vonderaLaunch: { minor: 79_900, currency: "EGP", per: "month", source: "https://www.vondera.app/en/pricing", checkedOn: "2027-01-01" },
  vonderaGrowth: { minor: 99_900, currency: "EGP", per: "month", source: "https://www.vondera.app/en/pricing", checkedOn: "2027-01-01" },
  vonderaScale: { minor: 149_900, currency: "EGP", per: "month", source: "https://www.vondera.app/en/pricing", checkedOn: "2027-01-01" },
  ycSolo: { minor: 2_900, currency: "USD", per: "month", source: "https://youcan.shop/llms.txt", checkedOn: "2027-01-01" },
  ycCodFee: { minor: 50, currency: "percent", per: "sale", source: "https://youcan.shop/en/pricing", checkedOn: "2027-01-01" },
  ycOnlineFee: { minor: 100, currency: "percent", per: "sale", source: "https://youcan.shop/en/pricing", checkedOn: "2027-01-01" },
  wixCore: { minor: 2_900, currency: "USD", per: "month", source: "https://www.wix.com/plans", checkedOn: "2027-01-01" },
  sqBasic: { minor: 1_900, currency: "USD", per: "month", source: "https://www.squarespace.com/pricing", checkedOn: "2027-01-01" },
  sqCore: { minor: 2_700, currency: "USD", per: "month", source: "https://www.squarespace.com/pricing", checkedOn: "2027-01-01" },
  sqBasicFee: { minor: 200, currency: "percent", per: "sale", source: "https://www.squarespace.com/pricing", checkedOn: "2027-01-01" },
} as const satisfies Record<string, CompetitorPrice>;

export type CompetitorPriceKey = keyof typeof COMPETITOR_PRICES;

const TALLABY_PRICE_NAMES = ["orderFee", "basic", "pro", "topUpMin", "topUpMax"] as const;

/** The monthly order count of the compare pages' cost example (copy uses `{costOrders}`, never the number). */
export const COST_EXAMPLE_ORDERS = 500;

/**
 * Prices computed for the compare pages' cost example: a month of
 * `COST_EXAMPLE_ORDERS` orders on a per-order plan. Free's is in piastres
 * (exact EGP); EasyOrders' is in USD cents (a competitor price, shown "≈ EGP").
 */
export const VOLUME_PRICE_CENTS = {
  freeAtVolume: COST_EXAMPLE_ORDERS * FREE_ORDER_FEE_PIASTRES,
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
export const COPY_VARS = { days: String(ORDER_GRACE_DAYS_NEW), costOrders: COST_EXAMPLE_ORDERS.toLocaleString("en-US"), basicOrders: basicBreakEvenOrders().toLocaleString("en-US") } as const;

/** A competitor price in USD cents (SAR through its peg) to show as "≈ EGP", or null when it shows as published (EGP, percent). */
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
 * Every price token: ours as exact EGP (`formatEgpPrice`), competitors' USD and
 * SAR prices through `formatCompetitorUsd` (USD cents in, "≈ EGP" out), competitors'
 * EGP prices and percentages as published.
 */
export function priceVarsWith(formatCompetitorUsd: (usdCents: number) => string, locale = "ar"): MarketingPriceVars {
  const competitors = Object.fromEntries(
    (Object.entries(COMPETITOR_PRICES) as [CompetitorPriceKey, CompetitorPrice][]).map(([key, price]) => {
      const cents = competitorPriceUsdCents(price);
      return [key, cents === null ? formatNativeCompetitorPrice(price, locale) : formatCompetitorUsd(cents)];
    }),
  ) as Record<CompetitorPriceKey, string>;
  return {
    orderFee: formatEgpPrice(FREE_ORDER_FEE_PIASTRES, locale),
    basic: formatEgpPrice(BASIC_MONTHLY_PIASTRES, locale),
    pro: formatEgpPrice(PRO_MONTHLY_PIASTRES, locale),
    topUpMin: formatEgpPrice(TOP_UP_MIN_PIASTRES, locale),
    topUpMax: formatEgpPrice(TOP_UP_MAX_PIASTRES, locale),
    freeAtVolume: formatEgpPrice(VOLUME_PRICE_CENTS.freeAtVolume, locale),
    eoAtVolume: formatCompetitorUsd(VOLUME_PRICE_CENTS.eoAtVolume),
    ...competitors,
    ...COPY_VARS,
  };
}

/**
 * The price tokens: our prices in exact EGP, a competitor's USD price as "≈ EGP"
 * at `rate` (`formatEgpApprox` from the billing module, as in the dashboard).
 * `isolate: false` drops the bidi isolates for meta descriptions and structured data.
 */
export function marketingPriceVars(rate: number, locale: string, { isolate = true }: { isolate?: boolean } = {}): MarketingPriceVars {
  const vars = priceVarsWith((cents) => formatEgpApprox(cents, rate, locale), locale);
  if (isolate) return vars;
  return Object.fromEntries(Object.entries(vars).map(([key, value]) => [key, stripBidiIsolates(value)])) as MarketingPriceVars;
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

/** Orders a month from which Basic costs less than Free's order fees (exact: 499 / 2 = 250). */
export function basicBreakEvenOrders(): number {
  return Math.ceil(BASIC_MONTHLY_PIASTRES / FREE_ORDER_FEE_PIASTRES);
}

/** The Basic break-even as copy shows it: rounded up to the next 50 (251 becomes 300). */
export function basicBreakEvenOrdersShown(): number {
  return Math.ceil(basicBreakEvenOrders() / 50) * 50;
}

/** Orders a month from which Pro costs less than Free's order fees. */
export function proBreakEvenOrders(): number {
  return Math.ceil(PRO_MONTHLY_PIASTRES / FREE_ORDER_FEE_PIASTRES);
}

/** The break-even as marketing copy shows it: rounded up to a clean hundred (749.5 becomes 800). */
export function proBreakEvenOrdersShown(): number {
  return Math.ceil(proBreakEvenOrders() / 100) * 100;
}

export type PlanEstimateInput = { orders: number };

export type PlanEstimate = {
  freePiastres: number;
  basicPiastres: number;
  proPiastres: number;
  /** Free or Basic: Pro has the same features as Basic at a higher price, so it is never the cheaper one. */
  cheaper: "free" | "basic" | "same";
  /** The monthly difference between Free and Basic, always positive or zero. */
  savingPiastres: number;
};

const cheaperOf = (free: number, basic: number): PlanEstimate["cheaper"] => (free === basic ? "same" : free < basic ? "free" : "basic");

/** A month on each plan from the orders alone, before any apps or extra packs: those prices live in the dashboard. */
export function estimatePlans({ orders }: PlanEstimateInput): PlanEstimate {
  const count = Math.max(0, Math.floor(orders));
  const freePiastres = count * FREE_ORDER_FEE_PIASTRES;
  return {
    freePiastres,
    basicPiastres: BASIC_MONTHLY_PIASTRES,
    proPiastres: PRO_MONTHLY_PIASTRES,
    cheaper: cheaperOf(freePiastres, BASIC_MONTHLY_PIASTRES),
    savingPiastres: Math.abs(freePiastres - BASIC_MONTHLY_PIASTRES),
  };
}

/** The Free plan's fee per order in EGP (EGP 2). Only the blog's price calculator below uses it. */
export const FLAT_FEE_EGP = FREE_ORDER_FEE_PIASTRES / 100;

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
