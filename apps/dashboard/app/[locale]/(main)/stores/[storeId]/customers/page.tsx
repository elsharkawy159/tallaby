import { Suspense } from "react";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { loadStorePageAccess } from "@/lib/stores/store-page.server";
import { OrdersLocked } from "@/components/orders/orders-locked";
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
  // A missing, deleted or foreign store is a 404 (rule 5), before any customer is read.
  const store = await loadStorePageAccess((await params).storeId);
  const lock = await currentOrderLock();
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;
  const query = await searchParams;
  return (
    <PageContainer data-clarity-mask="true">
      <Suspense fallback={<ListPageSkeleton />}>
        <CustomersData storeId={store.id} searchParams={query} />
      </Suspense>
    </PageContainer>
  );
}
