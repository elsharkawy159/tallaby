import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AdminPage, LoadError, PageSkeleton, UrlTabs, type UrlTab } from "@/components/admin-ui";
import type { RawSearchParams } from "../../../_components/data-table/search-params";
import { StoreWalletTable, type StoreWalletTableData } from "../../store-wallets.client";
import {
  loadSellerWallet,
  loadStoreTopUps,
  loadStoreWalletAudit,
  loadStoreWalletEntries,
  type LoadResult,
} from "../../store-wallets.data";
import {
  parseAuditParams,
  parseStoreTopUpParams,
  parseStoreWalletEntryParams,
  resolveSellerWalletTab,
  STORE_WALLETS_TAB_PARAM,
  tabKeep,
  type SellerWalletTab,
} from "../../store-wallets.params";
import { SellerWalletHeading, SellerWalletOverview } from "./seller-wallet-overview";

export const metadata = { title: "Seller wallet" };
export const instant = true;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface SellerWalletPageProps {
  params: Promise<{ sellerId: string }>;
  searchParams: Promise<RawSearchParams>;
}

const TABS: (UrlTab & { key: SellerWalletTab })[] = [
  { key: "ledger", label: "Transactions" },
  { key: "topups", label: "Top-ups" },
  { key: "audit", label: "Admin log" },
];

export default function SellerWalletPage(props: SellerWalletPageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="detail" />}>
      <SellerWalletData {...props} />
    </Suspense>
  );
}

/** One seller's store wallet: balance, checks, actions, breakdown, full ledger, top-ups and admin log. */
async function SellerWalletData({ params, searchParams }: SellerWalletPageProps) {
  const [{ sellerId }, query] = await Promise.all([params, searchParams]);
  if (!UUID_RE.test(sellerId)) notFound();

  const header = await loadSellerWallet(sellerId);
  if (!header.ok) {
    return (
      <AdminPage title="Seller wallet">
        <LoadError message={header.error} />
      </AdminPage>
    );
  }
  if (!header.data) notFound();

  const tab = resolveSellerWalletTab(query[STORE_WALLETS_TAB_PARAM]);
  return (
    <div className="mx-auto flex w-full max-w-[1480px] min-w-0 flex-col gap-5">
      <SellerWalletHeading sellerId={sellerId} header={header.data} />
      <SellerWalletOverview sellerId={sellerId} header={header.data} />
      <UrlTabs baseHref={`/wallets/sellers/${sellerId}`} active={tab} tabs={TABS} keep={tabKeep(query)} />
      <Suspense key={tab} fallback={<PageSkeleton />}>
        <SellerWalletRows sellerId={sellerId} tab={tab} query={query} />
      </Suspense>
    </div>
  );
}

/** Only the open tab's rows are read. */
async function SellerWalletRows({ sellerId, tab, query }: { sellerId: string; tab: SellerWalletTab; query: RawSearchParams }) {
  let result: LoadResult<{ rows: StoreWalletTableData["rows"]; totalCount: number }>;
  if (tab === "topups") result = await loadStoreTopUps(parseStoreTopUpParams(query, sellerId));
  else if (tab === "audit") result = await loadStoreWalletAudit(parseAuditParams(query, sellerId));
  else result = await loadStoreWalletEntries(parseStoreWalletEntryParams(query, sellerId));

  if (!result.ok) return <LoadError message={result.error} />;
  return (
    <StoreWalletTable
      data={{ tab, rows: result.data.rows } as StoreWalletTableData}
      totalCount={result.data.totalCount}
      showSeller={false}
    />
  );
}
