import { Suspense } from "react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { AdminPage, LoadError, PageSkeleton, StatGridSkeleton, UrlTabs, type UrlTab } from "@/components/admin-ui";
import type { RawSearchParams } from "../_components/data-table/search-params";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { CustomerWalletStatsCards, CustomerWalletTabs, CustomerWalletTable } from "./customer-wallets.data";
import { StoreWalletTotalsCards } from "./store-wallets.chunks";
import { StoreWalletTable, type StoreWalletTableData } from "./store-wallets.client";
import {
  loadStoreTopUps,
  loadStoreWalletAudit,
  loadStoreWalletEntries,
  loadStoreWalletTotals,
  loadStoreWallets,
  type LoadResult,
} from "./store-wallets.data";
import {
  parseAuditParams,
  parseStoreTopUpParams,
  parseStoreWalletEntryParams,
  parseStoreWalletListParams,
  resolveStoreWalletsTab,
  resolveWalletsScope,
  STORE_WALLETS_TAB_PARAM,
  tabKeep,
  WALLETS_SCOPE_PARAM,
  type StoreWalletsTab,
} from "./store-wallets.params";
import { WalletCredits } from "./wallet-credits.chunks";
import { WalletScopeFilter } from "./wallet-scope-filter.client";
import { resolveWalletsTab, WALLETS_TAB_PARAM } from "./wallets.params";

export const metadata = pageMetadata("/wallets");
export const instant = true;

interface WalletsPageProps {
  searchParams: Promise<RawSearchParams>;
}

/**
 * Store wallets (the seller ledger every order fee, sale, top-up and adjustment
 * goes through) by default, customer wallets with `?scope=customers`. Writes
 * happen in the row and seller-page actions, never here.
 */
export default function WalletsPage({ searchParams }: WalletsPageProps) {
  return (
    <AdminPage
      title={menuPage("/wallets").title}
      description="Balances, top-ups, fees and credits of store wallets. Customers' own wallets are a separate view."
      actions={
        <Suspense fallback={<Skeleton className="h-8 w-44 rounded-full" />}>
          <WalletScopeFilter />
        </Suspense>
      }
    >
      <Suspense
        fallback={
          <>
            <StatGridSkeleton />
            <PageSkeleton />
          </>
        }
      >
        <WalletsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function WalletsContent({ searchParams }: WalletsPageProps) {
  const params = await searchParams;
  if (resolveWalletsScope(params[WALLETS_SCOPE_PARAM]) === "customers") {
    const tab = resolveWalletsTab(params[WALLETS_TAB_PARAM]);
    return (
      <>
        <Suspense fallback={<StatGridSkeleton />}>
          <CustomerWalletStatsCards />
        </Suspense>
        <CustomerWalletTabs active={tab} params={params} />
        <Suspense key={tab} fallback={<PageSkeleton />}>
          <CustomerWalletTable params={params} />
        </Suspense>
      </>
    );
  }

  const tab = resolveStoreWalletsTab(params[STORE_WALLETS_TAB_PARAM]);
  return (
    <>
      <Suspense fallback={<StatGridSkeleton />}>
        <StoreWalletTotalsData />
      </Suspense>
      <UrlTabs baseHref="/wallets" active={tab} tabs={STORE_TABS} keep={tabKeep(params)} />
      {tab === "credits" ? (
        <WalletCredits range={params.range} />
      ) : (
        <Suspense key={tab} fallback={<PageSkeleton />}>
          <StoreWalletTableData tab={tab} params={params} />
        </Suspense>
      )}
    </>
  );
}

const STORE_TABS: (UrlTab & { key: StoreWalletsTab })[] = [
  { key: "wallets", label: "Balances" },
  { key: "topups", label: "Top-ups" },
  { key: "ledger", label: "Transactions" },
  { key: "credits", label: "Credits" },
  { key: "audit", label: "Admin log" },
];

async function StoreWalletTotalsData() {
  const totals = await loadStoreWalletTotals();
  return totals.ok ? <StoreWalletTotalsCards totals={totals.data} /> : <LoadError message={totals.error} />;
}

/** Only the open tab's rows are read. */
async function StoreWalletTableData({ tab, params }: { tab: Exclude<StoreWalletsTab, "credits">; params: RawSearchParams }) {
  let result: LoadResult<{ rows: StoreWalletTableData["rows"]; totalCount: number }>;
  if (tab === "topups") result = await loadStoreTopUps(parseStoreTopUpParams(params));
  else if (tab === "ledger") result = await loadStoreWalletEntries(parseStoreWalletEntryParams(params));
  else if (tab === "audit") result = await loadStoreWalletAudit(parseAuditParams(params));
  else result = await loadStoreWallets(parseStoreWalletListParams(params));

  if (!result.ok) return <LoadError message={result.error} />;
  return (
    <StoreWalletTable
      data={{ tab, rows: result.data.rows } as StoreWalletTableData}
      totalCount={result.data.totalCount}
      showSeller
    />
  );
}
