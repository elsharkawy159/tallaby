import { Suspense } from "react";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import { PageContainer } from "@/components/seller-ui";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { TransactionsSkeleton } from "../../_components/page.skeletons";
import { parseEntryFilter } from "../store-wallet.server";
import { WalletTransactionsSection } from "./transactions.data";

export const instant = true;

type SearchParams = { entries?: string | string[]; before?: string | string[] };

/** Wallet › Transactions: every store wallet entry, moved off /wallet (owner, 2026-11-27). Streamed, never cached (rule 8). */
export default function WalletTransactionsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<TransactionsSkeleton />}>
      <WalletTransactionsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function WalletTransactionsContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [{ entries, before }, seller] = await Promise.all([searchParams, requireSeller().catch((error) => error)]);
  if (isAccessError(seller)) redirect({ href: seller.code === "no_seller" ? "/signup" : "/login", locale: await getLocale() });
  if (seller instanceof Error) throw seller;

  return (
    <PageContainer>
      <WalletTransactionsSection
        sellerId={seller.sellerId}
        filter={parseEntryFilter(entries)}
        before={typeof before === "string" ? before : null}
      />
    </PageContainer>
  );
}
