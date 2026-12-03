import { cache } from "react";
import { DEFAULT_CURRENCY } from "@workspace/lib";
import { MIXED_CURRENCIES } from "@/lib/i18n/format";
import { loadAccountMoney } from "@/lib/stores/account-money.server";
import { loadBillingState } from "./billing-state.server";

/**
 * Today's EGP per USD, once per request: every USD price a seller sees is shown in
 * EGP at this rate (owner, 2026-11-09). The same rate /wallet's top-up quote uses.
 * Null before the first fetch or when the read fails; screens then show dollars.
 * Display only: nothing is charged from this read.
 */
export const getEgpPerUsd = cache(async (): Promise<number | null> => {
  const billing = await loadBillingState().catch(() => null);
  return billing?.marketRate && billing.marketRate > 0 ? billing.marketRate : null;
});

/**
 * `getEgpPerUsd` for one seller: null when their stores sell in another currency,
 * so Tallaby's own prices show in exact dollars, not in pounds they don't use.
 */
export async function getSellerEgpPerUsd(sellerId: string): Promise<number | null> {
  const { unit } = await loadAccountMoney(sellerId).catch(() => ({ unit: { currency: DEFAULT_CURRENCY } }));
  const usesPounds = unit.currency === DEFAULT_CURRENCY || unit.currency === MIXED_CURRENCIES;
  return usesPounds ? getEgpPerUsd() : null;
}
