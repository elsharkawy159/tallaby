import { cacheLife, cacheTag } from "next/cache";
import { billingTags } from "@workspace/cache";
import { exchangeRateSource, usdRatesFromResponse } from "@workspace/lib/billing";
import { getBillingState } from "@workspace/lib/billing/server";
import { getTranslations } from "next-intl/server";
import { FEED_CURRENCIES, type MarketingPriceTable, USD } from "./local-currency.lib";
import { FALLBACK_EGP_PER_USD, type MarketingPriceVars, marketingPriceVars } from "./pricing.lib";

/*
 * The rates are read through "use cache" (Cache Components), so every
 * tallaby.com page that shows a price stays static: 3 hours (`threeHours`, the
 * billing cron's own interval), cleared at once when the cron or the Admin
 * changes the rate (`billing:rate`, broadcast to this app's /api/revalidate).
 * A failed or slow read gives the fallback, cached a few minutes only
 * (`minutes`), so one bad read isn't shown for hours.
 */

/** The rate is optional on the page: past this, it shows the fallback rather than wait for the database. */
const READ_TIMEOUT_MS = 3000;

/** `promise`, or a rejection after `ms`. */
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`no answer in ${ms} ms`)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * EGP per USD for tallaby.com's "≈" figures: the rate the dashboard's /wallet
 * uses (Admin override, else the latest cron fetch, else the billing setting),
 * or `FALLBACK_EGP_PER_USD` if there is none or the read fails. Only the rate
 * leaves this function.
 */
export async function getMarketingEgpPerUsd(): Promise<number> {
  "use cache";
  cacheTag(billingTags.rate());
  try {
    const rate = (await withTimeout(getBillingState(), READ_TIMEOUT_MS)).marketRate;
    if (rate && Number.isFinite(rate) && rate > 0) {
      cacheLife("threeHours");
      return rate;
    }
  } catch (error) {
    console.error("[marketing] exchange rate read failed", error);
  }
  cacheLife("minutes");
  return FALLBACK_EGP_PER_USD;
}

/** The feed is slower than the database; past this the prices show in EGP and USD only. */
const FEED_TIMEOUT_MS = 10_000;

/**
 * USD→X rates of every country currency (`FEED_CURRENCIES`, ~160 numbers),
 * from the same feed as the billing cron; a currency the feed lacks or gives an
 * implausible rate for is left out, so its visitors see USD. Empty when the
 * feed fails (cached a few minutes only).
 */
async function getFeedRates(): Promise<Record<string, number>> {
  "use cache";
  cacheTag(billingTags.rate());
  try {
    const response = await fetch(exchangeRateSource(process.env.EXCHANGE_RATE_API_KEY).url, {
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`exchange rate feed http_${response.status}`);
    const rates = usdRatesFromResponse(await response.json(), FEED_CURRENCIES);
    if (Object.keys(rates).length === 0) throw new Error("exchange rate feed bad_response");
    cacheLife("threeHours");
    return rates;
  } catch (error) {
    console.error("[marketing] local currency rates read failed", error);
    cacheLife("minutes");
    return {};
  }
}

/**
 * USD→X rates for tallaby.com's local prices: EGP is always the billing rate
 * (so "1.62" matches /wallet), USD always 1, the others the feed's, or missing
 * when the feed fails (those visitors see USD). Never throws.
 */
export async function getMarketingUsdRates(): Promise<Record<string, number>> {
  const [egp, feed] = await Promise.all([getMarketingEgpPerUsd(), getFeedRates()]);
  return { ...feed, EGP: egp, [USD]: 1 };
}

/** `{orderFee}`, `{pro}`, `{topUpMin}`, … as "≈ … جنيه" / "≈ EGP …" at the live rate (owner, 2026-11-09). */
export async function getMarketingPriceVars(locale: string, options?: { isolate?: boolean }): Promise<MarketingPriceVars> {
  return marketingPriceVars(await getMarketingEgpPerUsd(), locale, options);
}

/** The price table for `VisitorPricesProvider` (the (site) layout): EGP in every language until the visitor's country is known (owner, 2026-11-16). */
export async function getMarketingPriceTable(locale: string): Promise<MarketingPriceTable> {
  const [rates, t] = await Promise.all([getMarketingUsdRates(), getTranslations({ locale, namespace: "pricing.plans" })]);
  return { locale, rates, labels: t.raw("currency") as Record<string, string> };
}
