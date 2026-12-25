import { cache, Suspense } from "react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { AdminPage, LoadError, PageSkeleton, StatGrid, UrlTabs } from "@/components/admin-ui";
import { paramsWithout, parseList, type RawSearchParams } from "../_components/data-table/search-params";
import { getSellerStats, getSellers } from "./sellers.server";
import { HeardAboutUsPanel, SellerStatsCards } from "./sellers.chunks";
import { SellersActions, SellersTable } from "./sellers.client";
import { activeStatusTab, parseSellersParams } from "./sellers.params";
import type { Seller, SellerStats } from "./sellers.types";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/sellers");
export const instant = true;

interface PageProps {
  searchParams: Promise<RawSearchParams>;
}

/** The sellers directory. URL params: sellers.params.ts. */
export default function SellersPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title="Sellers"
      description="Every seller account: contact, stores, days left before going offline, fee and wallet."
      actions={
        <Suspense fallback={<Skeleton className="h-8 w-48 rounded-full" />}>
          <SellersActions />
        </Suspense>
      }
    >
      <Suspense fallback={<StatsSkeleton />}>
        <SellersNumbers searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-10 w-full" />}>
        <StatusTabs searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<PageSkeleton />}>
        <SellersList searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** One read for the numbers and the tab counts. */
const loadStats = cache(getSellerStats);

async function SellersNumbers({ searchParams }: PageProps) {
  const [stats, params] = await Promise.all([loadStats(), searchParams]);
  if (!stats.success || !stats.data) return <LoadError message="The seller numbers could not be loaded." />;
  return (
    <>
      <SellerStatsCards stats={stats.data} />
      <HeardAboutUsPanel counts={stats.data.heardAboutUs} selected={parseList(params.source)} />
    </>
  );
}

/** Presets over the `status` filter. */
async function StatusTabs({ searchParams }: PageProps) {
  const [stats, params] = await Promise.all([loadStats(), searchParams]);
  const counts: Partial<SellerStats> = stats.data ?? {};
  return (
    <UrlTabs
      baseHref="/sellers"
      param="status"
      active={activeStatusTab(params)}
      keep={paramsWithout(params, "status")}
      tabs={[
        { key: "all", label: "All sellers", count: counts.totalSellers },
        { key: "approved", label: "Approved", count: counts.activeSellers },
        { key: "pending", label: "Pending", count: counts.pendingSellers },
        { key: "suspended", label: "Suspended", count: counts.suspendedSellers },
      ]}
    />
  );
}

async function SellersList({ searchParams }: PageProps) {
  const result = await getSellers(parseSellersParams(await searchParams));
  if (!result.success) return <LoadError message="The sellers could not be loaded." />;
  return <SellersTable sellers={result.data as Seller[]} totalCount={result.totalCount ?? 0} />;
}

function StatsSkeleton() {
  return (
    <>
      <StatGrid>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-[14px]" />
        ))}
      </StatGrid>
      <Skeleton className="h-16 w-full rounded-[14px]" />
    </>
  );
}
