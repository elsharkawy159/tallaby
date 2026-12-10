import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { Store } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageContainer, SellerButton } from "@/components/seller-ui";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { OrdersLocked } from "@/components/orders/orders-locked";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { EmptyState, HomeCard } from "../_components/home-ui";
import { ReportsShell } from "./reports.client";
import { StoreReportData } from "./reports.data";
import { parseReportRange, pickReportStore } from "./reports.lib";

export const instant = true;

type SearchParams = { store?: string | string[]; range?: string | string[] };

/**
 * Reports (ROADMAP.md F-15a): one store's funnel, sales by source, refusals
 * by governorate and best/worst products for 7, 30 or 90 Cairo days.
 * `?store=` is only kept when it is one of the seller's own stores; the
 * sidebar's store is the default.
 */
export default function ReportsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<ReportsPageSkeleton />}>
      <ReportsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ReportsContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  // Sales totals wait for activation like the orders behind them (ROADMAP.md F-68).
  const lock = await currentOrderLock();
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;

  const [params, { stores, selected }, t] = await Promise.all([
    searchParams,
    getSellerStores(),
    getTranslations("reports"),
  ]);
  const range = parseReportRange(params.range);
  const storeId = pickReportStore(
    params.store,
    stores.map((s) => s.id),
    selected?.id ?? null,
  );

  return (
    <ReportsShell stores={stores.map(({ id, name }) => ({ id, name }))} storeId={storeId} range={range}>
      {storeId ? (
        <Suspense key={`${storeId}:${range}`} fallback={<ReportSkeleton />}>
          <StoreReportData storeId={storeId} range={range} />
        </Suspense>
      ) : (
        <HomeCard>
          <EmptyState
            icon={Store}
            title={t("noStoreTitle")}
            description={t("noStoreDescription")}
            action={
              <SellerButton asChild size="sm">
                <Link href="/stores">{t("noStoreCta")}</Link>
              </SellerButton>
            }
          />
        </HomeCard>
      )}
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
          <Skeleton key={i} className="h-[104px] rounded-[24px]" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3.5 max-[1020px]:grid-cols-1">
        <Skeleton className="h-[340px] rounded-[24px]" />
        <Skeleton className="h-[340px] rounded-[24px]" />
      </div>
      <Skeleton className="h-[320px] rounded-[24px]" />
    </div>
  );
}
