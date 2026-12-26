import { Suspense } from "react";
import { PageContainer } from "@/components/seller-ui";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { OrdersLocked, StaffOrdersLocked } from "@/components/orders/orders-locked";
import { loadOrderLock } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { ReportsShell } from "@/app/[locale]/(main)/reports/reports.client";
import { StoreReportData } from "@/app/[locale]/(main)/reports/reports.data";
import { parseReportRange } from "@/app/[locale]/(main)/reports/reports.lib";

export const instant = true;

type SearchParams = { range?: string | string[] };
type Props = { params: Promise<{ storeId: string }>; searchParams: Promise<SearchParams> };

/**
 * Insights › Reports (ROADMAP.md F-15a, F-145d; `/reports` redirects here): this
 * store's funnel, sales by source, refusals by governorate and best/worst
 * products for 7, 30 or 90 Cairo days. The store is the one in the address.
 */
export default function StoreReportsPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<ReportsPageSkeleton />}>
      <ReportsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ReportsContent({ params, searchParams }: Props) {
  // A missing, deleted or foreign store is a 404 (rule 5), before anything else is read; a
  // shared store needs reports.view (F-09d).
  const { actor, seller, store } = await loadStorePageAccessFor((await params).storeId, "reports.view");
  // Sales totals wait for activation like the orders behind them (ROADMAP.md F-68): the store OWNER's.
  const lock = await loadOrderLock(seller.sellerId);
  if (lock.ordersLocked) return actor.kind === "staff" ? <StaffOrdersLocked /> : <OrdersLocked lock={lock} />;

  // The store picker: the seller's own stores; a staff member sees only this one (never the owner's others).
  const [query, stores] = await Promise.all([
    searchParams,
    actor.kind === "staff" ? [{ id: store.id, name: store.name }] : getSellerStores().then((list) => list.stores),
  ]);
  const range = parseReportRange(query.range);

  return (
    <ReportsShell stores={stores.map(({ id, name }) => ({ id, name }))} storeId={store.id} range={range}>
      <Suspense key={`${store.id}:${range}`} fallback={<ReportSkeleton />}>
        <StoreReportData storeId={store.id} range={range} />
      </Suspense>
    </ReportsShell>
  );
}

/** The whole page while the lock and the store list load: the header, then the report. */
function ReportsPageSkeleton() {
  return (
    <PageContainer>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-48 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <ReportSkeleton />
    </PageContainer>
  );
}

function ReportSkeleton() {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="grid grid-cols-3 gap-3.5 max-[1180px]:grid-cols-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[104px] rounded-(--s-r-card)" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3.5 max-[1020px]:grid-cols-1">
        <Skeleton className="h-[340px] rounded-(--s-r-card)" />
        <Skeleton className="h-[340px] rounded-(--s-r-card)" />
      </div>
      <Skeleton className="h-[320px] rounded-(--s-r-card)" />
    </div>
  );
}
