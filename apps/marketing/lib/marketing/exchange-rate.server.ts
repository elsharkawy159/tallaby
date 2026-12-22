import { cacheLife, cacheTag } from "next/cache";
import { billingTags } from "@workspace/cache";
import { getBillingState } from "@workspace/lib/billing/server";
import { FALLBACK_EGP_PER_USD, type MarketingPriceTable, type MarketingPriceVars, marketingPriceVars } from "./pricing.lib";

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
 * EGP per USD for the "≈ EGP" figures of competitors' USD prices: the rate the dashboard's /wallet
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

/** `{orderFee}`, `{pro}`, `{topUpMin}`, … : ours exact in EGP, a competitor's USD price as "≈ EGP" at the live rate. */
export async function getMarketingPriceVars(locale: string, options?: { isolate?: boolean }): Promise<MarketingPriceVars> {
  return marketingPriceVars(await getMarketingEgpPerUsd(), locale, options);
}

/** What `VisitorPricesProvider` (the (site) layout) needs: the locale and the rate for competitors' "≈ EGP" prices. Our own prices are exact EGP. */
export async function getMarketingPriceTable(locale: string): Promise<MarketingPriceTable> {
  return { locale, rate: await getMarketingEgpPerUsd() };
}
