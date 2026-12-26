import { connection } from "next/server";
import { Banknote, ShoppingCart, Users, Wallet } from "lucide-react";
import { getAffiliates, getAffiliateStats } from "@/actions/affiliates";
import { LoadError, StatCard, StatGrid, money, number } from "@/components/admin-ui";
import { AffiliatesTable } from "./affiliate.client";
import { parseAffiliateParams } from "./affiliate.params";
import type { AffiliatesPageProps } from "./affiliate.types";

export async function AffiliateNumbers() {
  // A prefetch stops here: a session check cut short there would read as a failure.
  await connection();
  const result = await getAffiliateStats();
  if (!result.success) return <LoadError message="The affiliate numbers could not be loaded." />;
  const stats = result.data;
  return (
    <StatGrid>
      <StatCard label="Affiliates" value={stats.totalAffiliates} icon={Users} hint={`${number(stats.activeAffiliates)} active`} />
      <StatCard label="Referred orders" value={stats.totalReferredOrders} icon={ShoppingCart} hint={`${number(stats.deliveredOrders)} delivered`} />
      <StatCard label="Affiliate profit" value={money(stats.totalProfit)} icon={Banknote} hint={`${money(stats.pendingProfit)} pending`} />
      <StatCard label="In their wallets" value={money(stats.totalWalletBalance)} icon={Wallet} hint={`Customers saved ${money(stats.customerSavings)}`} />
    </StatGrid>
  );
}

export async function AffiliateList({ searchParams }: AffiliatesPageProps) {
  const result = await getAffiliates(parseAffiliateParams(await searchParams));
  if (!result.success) return <LoadError message="The affiliates could not be loaded." />;
  return <AffiliatesTable rows={result.data.rows} totalCount={result.data.totalCount} />;
}
