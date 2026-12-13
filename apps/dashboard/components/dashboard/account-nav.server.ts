import { cache } from "react";
import { getLocale } from "next-intl/server";
import { getStoreWalletBalance } from "@/app/[locale]/(main)/wallet/store-wallet.server";
import { loadOrderLock } from "@/lib/auth/require-seller.server";
import { formatWalletMoney } from "@/lib/i18n/format";
import { EMPTY_ACCOUNT_NAV, trialDaysLeft, type AccountNavData } from "./account-nav.lib";

/**
 * The account block's Wallet data for the session seller (`sellerId` comes
 * from requireSeller / the shell's access check, never from the client).
 * Memoized per request only: the sidebar and the phone's More sheet share one
 * read, and money is never cached across requests (CLAUDE.md rule 8). A failed
 * read hides the balance rather than breaking the menu.
 */
export const loadAccountNav = cache(async (sellerId: string): Promise<AccountNavData> => {
  try {
    const [wallet, lock, locale] = await Promise.all([
      getStoreWalletBalance(sellerId),
      loadOrderLock(sellerId),
      getLocale(),
    ]);
    return {
      walletBalance: wallet ? formatWalletMoney(wallet.balance, wallet.currency, locale) : null,
      walletNegative: (wallet?.balance ?? 0) < 0,
      trialDaysLeft: trialDaysLeft(lock),
    };
  } catch (error) {
    console.error("Error loading the account menu:", error);
    return EMPTY_ACCOUNT_NAV;
  }
});
