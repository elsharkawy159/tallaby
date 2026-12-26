import { Suspense } from "react";
import { ReceiptText } from "lucide-react";
import { Link, redirect } from "@/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Note, PageContainer, TextAction } from "@/components/seller-ui";
import { isAccessError, loadOrderLock, requireSeller } from "@/lib/auth/require-seller.server";
import { TOP_UP_TO_GO_ONLINE_NOTICE } from "@/lib/billing/top-up-to-go-online.lib";
import { WalletSkeleton } from "../_components/page.skeletons";
import { StoreWalletSection } from "./store-wallet.data";
import { WalletPlansSection } from "./wallet-plans.data";

export const instant = true;

type SearchParams = { entries?: string | string[]; before?: string | string[]; topup?: string | string[]; notice?: string | string[] };

/**
 * Store wallet: balance and top-up (moved from /financial, 2026-10-18). The ledger entries are on
 * /wallet/transactions since 2026-11-27 (owner); an old /wallet?entries= link opens them there.
 * Money page: streamed, never cached (rule 8).
 */
export default function WalletPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<WalletSkeleton />}>
      <WalletContent searchParams={searchParams} />
    </Suspense>
  );
}

async function WalletContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [{ entries, before, topup, notice }, seller] = await Promise.all([searchParams, requireSeller().catch((error) => error)]);
  if (isAccessError(seller)) redirect({ href: seller.code === "no_seller" ? "/signup" : "/login", locale: await getLocale() });
  if (seller instanceof Error) throw seller;
  // A bookmarked filter or "older" link of the old entries list (rule 3).
  if (typeof entries === "string" || typeof before === "string") {
    const search = new URLSearchParams();
    if (typeof entries === "string") search.set("entries", entries);
    if (typeof before === "string") search.set("before", before);
    redirect({ href: `/wallet/transactions?${search.toString()}`, locale: await getLocale() });
  }
  // Sent here by a refused Publish / "Website live" (docs/seller-top-up-rules.md §4). Only while it is
  // still true, so the line goes once the seller is activated (loadOrderLock is cached per request).
  const tNav = await getTranslations("nav");
  const goOnlineNotice =
    notice === TOP_UP_TO_GO_ONLINE_NOTICE && (await loadOrderLock(seller.sellerId)).storeOffline
      ? (await getTranslations("orderLock"))("goOnlineTopUp")
      : null;

  return (
    <PageContainer>
      {goOnlineNotice && (
        <Note tone="amber">
          <span role="alert">{goOnlineNotice}</span>
        </Note>
      )}
      <StoreWalletSection sellerId={seller.sellerId} openTopUp={topup === "1"} />
      {/* Transactions left the sidebar (F-145): the wallet page leads there. */}
      <TextAction asChild className="self-start">
        <Link href="/wallet/transactions">
          <ReceiptText aria-hidden />
          {tNav("transactions")}
        </Link>
      </TextAction>
      <Suspense fallback={null}>
        <WalletPlansSection sellerId={seller.sellerId} />
      </Suspense>
    </PageContainer>
  );
}
