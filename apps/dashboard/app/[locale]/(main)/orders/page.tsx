import { Suspense } from "react";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { OrdersLocked } from "@/components/orders/orders-locked";
import { PageContainer } from "@/components/seller-ui";
import { VendorOrdersData } from "./vendor-orders.data";
import { ListPageSkeleton } from "./orders-page-frame";
import type { OrdersListFilters } from "./orders-view.lib";

export const instant = true;

// Filters and paging live in the URL. `order` (from the header search) opens that order on load.
type SearchParams = Partial<Record<keyof OrdersListFilters | "order", string | string[] | undefined>>;

/** The shell is the list skeleton; the lock, the URL and the orders stream in below it. */
export default function OrdersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <ListPageSkeleton />
        </PageContainer>
      }
    >
      <OrdersContent searchParams={searchParams} />
    </Suspense>
  );
}

async function OrdersContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const lock = await currentOrderLock();
  // Not activated: no order shows, the first one included, only the top-up message (F-84; owner 2026-11-16).
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;
  const params = await searchParams;

  return (
    <PageContainer data-clarity-mask="true">
      <Suspense fallback={<ListPageSkeleton />}>
        <VendorOrdersData searchParams={params} />
      </Suspense>
    </PageContainer>
  );
}
