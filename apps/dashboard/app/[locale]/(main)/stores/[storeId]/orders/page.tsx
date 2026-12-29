import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import { loadOrderLock } from "@/lib/auth/require-seller.server";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { OrdersLocked, StaffOrdersLocked } from "@/components/orders/orders-locked";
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
  // The owner, or staff whose role has orders.view (F-09d); a missing, deleted or foreign store is a 404 (rule 5).
  const { actor, seller, store } = await loadStorePageAccessFor((await params).storeId, "orders.view");
  // The OWNER's lock (seller is the owner's account): staff never see the wallet top-up screen.
  const lock = await loadOrderLock(seller.sellerId);
  // Not activated: no order shows, the first one included, only the top-up message (F-84; owner 2026-11-16).
  if (lock.ordersLocked) return actor.kind === "staff" ? <StaffOrdersLocked /> : <OrdersLocked lock={lock} />;
  const query = await searchParams;

  return (
    <AccessProvider permissions={actor.permissions}>
      <PageContainer data-clarity-mask="true">
        <Suspense fallback={<ListPageSkeleton />}>
          <VendorOrdersData storeId={store.id} searchParams={query} />
        </Suspense>
      </PageContainer>
    </AccessProvider>
  );
}
