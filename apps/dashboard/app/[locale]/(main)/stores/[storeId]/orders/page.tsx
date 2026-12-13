import { Suspense } from "react";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { loadStorePageAccess } from "@/lib/stores/store-page.server";
import { OrdersLocked } from "@/components/orders/orders-locked";
import { PageContainer } from "@/components/seller-ui";
import { VendorOrdersData } from "@/app/[locale]/(main)/orders/vendor-orders.data";
import { ListPageSkeleton } from "@/app/[locale]/(main)/orders/orders-page-frame";
import type { OrdersListFilters } from "@/app/[locale]/(main)/orders/orders-view.lib";

export const instant = true;

// Filters and paging live in the URL. `order` (header search, emails, push, bell) opens that order on load.
type SearchParams = Partial<Record<keyof OrdersListFilters | "order", string | string[] | undefined>>;
type Props = { params: Promise<{ storeId: string }>; searchParams: Promise<SearchParams> };

/** Orders of the store in the address (F-145d; `/orders` redirects here). The shell is the list skeleton. */
export default function StoreOrdersPage({ params, searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <ListPageSkeleton />
        </PageContainer>
      }
    >
      <OrdersContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function OrdersContent({ params, searchParams }: Props) {
  // A missing, deleted or foreign store is a 404 (rule 5), before any order is read.
  const store = await loadStorePageAccess((await params).storeId);
  const lock = await currentOrderLock();
  // Not activated: no order shows, the first one included, only the top-up message (F-84; owner 2026-11-16).
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;
  const query = await searchParams;

  return (
    <PageContainer data-clarity-mask="true">
      <Suspense fallback={<ListPageSkeleton />}>
        <VendorOrdersData storeId={store.id} searchParams={query} />
      </Suspense>
    </PageContainer>
  );
}
