import { BellRing, Clock, Coins, ShoppingCart } from "lucide-react";
import { getPendingCartStats, getPendingCarts } from "@/actions/pending-carts";
import { LoadError, StatCard, StatGrid, UrlTabs, money, number } from "@/components/admin-ui";
import type { RawSearchParams } from "../_components/data-table/search-params";
import { PendingCartsTable } from "./pending-carts.client";
import { PENDING_CARTS_VIEW_PARAM, keepForView, parsePendingCartsParams } from "./pending-carts.params";
import type { PendingCart, PendingCartStats } from "./pending-carts.types";

/**
 * Stats + list load one after the other in one Suspense boundary.
 * Parallel Suspense sections each open their own DB work; together with the
 * layout sidebar count query they oversubscribed the serverless pool (max:4)
 * and wedged against Supabase's :6543 transaction pooler.
 */
export async function PendingCartsData({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const params = await searchParams;
  const query = parsePendingCartsParams(params);
  const statsResult = await getPendingCartStats();
  const cartsResult = await getPendingCarts(query);
  const stats = statsResult.success ? (statsResult.data ?? null) : null;

  return (
    <>
      {stats ? <CartStats stats={stats} /> : <LoadError message="The cart numbers could not be loaded." />}
      <UrlTabs
        baseHref="/pending-carts"
        param={PENDING_CARTS_VIEW_PARAM}
        active={query.view ?? "all"}
        keep={keepForView(params)}
        tabs={[
          { key: "all", label: "All", count: stats?.activeCarts },
          { key: "with-items", label: "With items", count: stats?.withItems },
          { key: "abandoned", label: "Abandoned", count: stats?.abandoned },
        ]}
      />
      {cartsResult.success ? (
        <PendingCartsTable
          carts={(cartsResult.data ?? []) as PendingCart[]}
          totalCount={cartsResult.totalCount ?? 0}
        />
      ) : (
        <LoadError message="The carts could not be loaded." />
      )}
    </>
  );
}

function CartStats({ stats }: { stats: PendingCartStats }) {
  return (
    <StatGrid>
      <StatCard
        label="Active carts"
        value={stats.activeCarts}
        icon={ShoppingCart}
        hint={`Not ordered yet, ${number(stats.withItems)} with items`}
      />
      <StatCard label="Cart value" value={money(stats.cartValue)} icon={Coins} hint="Items in active carts, EGP carts only" />
      <StatCard
        label="Abandoned"
        value={stats.abandoned}
        icon={Clock}
        hint={`With items, no activity for ${stats.abandonedDays}+ days`}
      />
      <StatCard label="Reminded" value={stats.reminded} icon={BellRing} hint="Active carts that got our WhatsApp reminder" />
    </StatGrid>
  );
}
