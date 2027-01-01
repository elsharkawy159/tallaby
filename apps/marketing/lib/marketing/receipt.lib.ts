import { formatEgpApprox } from "@workspace/lib/billing";
import type { CompetitorReceipt } from "./compare.lib";
import { COMPETITOR_PRICES, competitorPriceUsdCents, estimatePlans, formatEgpPrice, PLAN_PRICES, type CompetitorPriceKey } from "./pricing.lib";

/** The order counts a visitor can pick on an alternatives page, and the one it opens with. */
export const RECEIPT_ORDERS = [50, 100, 300, 1000] as const;
export const RECEIPT_DEFAULT_ORDERS = 100;

export type ReceiptLines = { subscription: string; orderFees: string; total: string };

/** Tallaby's month: Starter's order fees, or Plus once it costs less. Exact EGP. */
export function tallabyReceipt(orders: number, locale: string): ReceiptLines & { plan: "free" | "basic" } {
  const { freePiastres, basicPiastres } = estimatePlans({ orders });
  const plan = freePiastres <= basicPiastres ? "free" : "basic";
  const money = (piastres: number) => formatEgpPrice(piastres, locale);
  return plan === "free"
    ? { plan, subscription: money(0), orderFees: money(freePiastres), total: money(freePiastres) }
    : { plan, subscription: money(PLAN_PRICES.basic.monthlyPiastres), orderFees: money(0), total: money(PLAN_PRICES.basic.monthlyPiastres) };
}

/**
 * A competitor's month from its listed prices: EGP prices exact, dollars and
 * riyals as "≈ EGP" at `rate`. `saleFee` (a percentage) is not in the total:
 * it depends on what the store sells, so the page shows it as its own line.
 */
export function competitorReceipt(receipt: CompetitorReceipt, orders: number, rate: number, locale: string): ReceiptLines {
  const keys = [receipt.base, receipt.perOrder].filter((key): key is CompetitorPriceKey => Boolean(key));
  const inEgp = keys.length > 0 && keys.every((key) => COMPETITOR_PRICES[key].currency === "EGP");
  const minor = (key?: CompetitorPriceKey) => (key ? (inEgp ? COMPETITOR_PRICES[key].minor : (competitorPriceUsdCents(COMPETITOR_PRICES[key]) ?? 0)) : 0);
  const money = (amount: number) => (amount === 0 || inEgp ? formatEgpPrice(amount, locale) : formatEgpApprox(amount, rate, locale));
  const base = minor(receipt.base);
  const fees = minor(receipt.perOrder) * orders;
  return { subscription: money(base), orderFees: money(fees), total: money(base + fees) };
}
