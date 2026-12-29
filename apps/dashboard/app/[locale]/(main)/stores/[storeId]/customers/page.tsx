import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import { loadOrderLock } from "@/lib/auth/require-seller.server";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { OrdersLocked, StaffOrdersLocked } from "@/components/orders/orders-locked";
import { PageContainer } from "@/components/seller-ui";
import { ListPageSkeleton } from "@/app/[locale]/(main)/orders/orders-page-frame";
import { CustomersData } from "@/app/[locale]/(main)/orders/customers/customers.data";

export const instant = true;

type Query = Partial<Record<"q" | "filter" | "sort" | "tag" | "page" | "size", string | string[] | undefined>>;
type Props = { params: Promise<{ storeId: string }>; searchParams: Promise<Query> };

/** Customers: one row per customer of this store, from its orders (ROADMAP.md F-01, F-145d; `/orders/customers` redirects here). */
export default function StoreCustomersPage({ params, searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <ListPageSkeleton />
        </PageContainer>
      }
    >
      <CustomersContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function CustomersContent({ params, searchParams }: Props) {
  // The owner, or staff whose role has customers.view (F-09d); a missing, deleted or foreign store is a 404 (rule 5).
  const { actor, seller, store } = await loadStorePageAccessFor((await params).storeId, "customers.view");
  // The OWNER's lock (seller is the owner's account): staff never see the wallet top-up screen.
  const lock = await loadOrderLock(seller.sellerId);
  if (lock.ordersLocked) return actor.kind === "staff" ? <StaffOrdersLocked /> : <OrdersLocked lock={lock} />;
  const query = await searchParams;
  return (
    <AccessProvider permissions={actor.permissions}>
      <PageContainer data-clarity-mask="true">
        <Suspense fallback={<ListPageSkeleton />}>
          <CustomersData storeId={store.id} searchParams={query} />
        </Suspense>
      </PageContainer>
    </AccessProvider>
  );
}
