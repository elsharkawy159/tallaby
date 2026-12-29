import { FREE_ORDER_FEE_PIASTRES, TOP_UP_PRESETS_PIASTRES } from "@workspace/lib/billing";
import { STORE_TOP_UP_MAX_PIASTRES, STORE_TOP_UP_MIN_EGP } from "@workspace/lib/store-wallet";
import { formatNumber, formatWalletMoney, moneyUnitText } from "@/lib/i18n/format";

/** The Free plan's fee per order, in EGP (EGP 2, owner 2026-12-22). Basic and Pro pay none. */
export const FEE_PER_ORDER_EGP = FREE_ORDER_FEE_PIASTRES / 100;

export const TOP_UP_MAX_EGP = STORE_TOP_UP_MAX_PIASTRES / 100;

/** What /wallet calls the pound: the dashboard's word for it. */
export const walletPoundLabel = (locale: string) => moneyUnitText(locale);

/** An amount on /wallet. Show it in a <bdi> with no dir, so Arabic reads "277 جنيه" right to left. */
export const walletMoney = formatWalletMoney;

/** The amounts offered as one-tap choices: EGP 300, 500, 1,000, 2,000 and 5,000 (owner, 2026-12-29). */
export const TOP_UP_PRESETS: readonly number[] = TOP_UP_PRESETS_PIASTRES.map((piastres) => piastres / 100);
/** The card marked as the most chosen. */
export const POPULAR_TOP_UP = 1000;
/** The card already chosen when the page opens: the smallest one (owner, 2026-12-23). */
export const DEFAULT_TOP_UP = STORE_TOP_UP_MIN_EGP;

/** The +/- buttons beside the amount field move by this much (EGP). */
export const TOP_UP_STEP_EGP = 50;

/** How many orders an amount covers at the Free plan's fee (none for zero or less). */
export function ordersCovered(amount: number): number {
  if (amount <= 0) return 0;
  return Math.floor(Math.round(amount * 100) / FREE_ORDER_FEE_PIASTRES);
}

/** The values of an order-count message: count picks the plural, formatted is what is shown ("16,666" in both languages). */
export const orderCountValues = (count: number, locale: string) => ({ count, formatted: formatNumber(count, locale) });

/** The amount after a +/- tap, kept within the top-up limits. */
export function stepTopUpAmount(current: number, delta: number, min: number = STORE_TOP_UP_MIN_EGP): number {
  return Math.min(TOP_UP_MAX_EGP, Math.max(min, (current || 0) + delta));
}
