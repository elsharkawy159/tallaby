import { ArrowDownToLine, Banknote, HandCoins, Wallet as WalletIcon } from "lucide-react";
import { LoadError, StatCard, StatGrid, UrlTabs, money, type UrlTab } from "@/components/admin-ui";
import type { RawSearchParams } from "../_components/data-table/search-params";
import { tabKeep } from "./store-wallets.params";
import { CustomerWalletsTable } from "./wallets.client";
import { parseWalletsParams, type WalletsTab } from "./wallets.params";
import { getPayoutRequests, getTopUpRequests, getWalletStats, getWallets } from "./wallets.server";
import type { PayoutRequestFilters, TopUpRequestFilters, WalletFilters } from "./wallets.types";

/** `/wallets?scope=customers`: the money customers keep with Tallaby (`user_wallets`). */

const TABS: (UrlTab & { key: WalletsTab })[] = [
  { key: "payouts", label: "Payout requests" },
  { key: "topups", label: "Top-ups" },
  { key: "wallets", label: "Balances" },
];

export function CustomerWalletTabs({ active, params }: { active: WalletsTab; params: RawSearchParams }) {
  return <UrlTabs baseHref="/wallets" active={active} tabs={TABS} keep={tabKeep(params)} />;
}

export async function CustomerWalletStatsCards() {
  const result = await getWalletStats();
  if (!result.success) return <LoadError message="The customer wallet numbers could not be loaded." />;
  const stats = result.data;
  return (
    <StatGrid>
      <StatCard label="Customer wallets" value={stats.totalWallets} icon={WalletIcon} href="/wallets?scope=customers&tab=wallets" />
      <StatCard
        label="Total balance"
        value={money(stats.totalBalance)}
        icon={Banknote}
        hint={`${money(stats.totalReserved)} reserved for payouts`}
      />
      <StatCard
        label="Open payouts"
        value={stats.pendingPayouts}
        icon={HandCoins}
        href="/wallets?scope=customers&status=pending,approved,processing"
        hint={`${money(stats.pendingPayoutAmount)}. Pending, approved or processing`}
      />
      <StatCard
        label="Open top-ups"
        value={stats.pendingTopUps}
        icon={ArrowDownToLine}
        href="/wallets?scope=customers&tab=topups&status=pending,processing"
        hint={`${money(stats.pendingTopUpAmount)}. Pending or processing`}
      />
    </StatGrid>
  );
}

/** Only the open tab's rows are read. */
export async function CustomerWalletTable({ params }: { params: RawSearchParams }) {
  const { tab, query } = parseWalletsParams(params);

  if (tab === "wallets") {
    const result = await getWallets(query as WalletFilters);
    if (!result.success) return <LoadError message="The wallets could not be loaded." />;
    return <CustomerWalletsTable data={{ tab, rows: result.data.rows }} totalCount={result.data.totalCount} />;
  }
  if (tab === "topups") {
    const result = await getTopUpRequests(query as TopUpRequestFilters);
    if (!result.success) return <LoadError message="The top-ups could not be loaded." />;
    return <CustomerWalletsTable data={{ tab, rows: result.data.rows }} totalCount={result.data.totalCount} />;
  }
  const result = await getPayoutRequests(query as PayoutRequestFilters);
  if (!result.success) return <LoadError message="The payout requests could not be loaded." />;
  return <CustomerWalletsTable data={{ tab, rows: result.data.rows }} totalCount={result.data.totalCount} />;
}
