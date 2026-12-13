import { Suspense } from "react";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { loadStorePageAccess } from "@/lib/stores/store-page.server";
import { OrdersLocked } from "@/components/orders/orders-locked";
import { ListPageSkeleton, OrdersPageFrame } from "@/app/[locale]/(main)/orders/orders-page-frame";
import { PendingCartsData } from "@/app/[locale]/(main)/orders/pending-carts/pending-carts.data";

export const instant = true;

type Props = {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Partial<Record<"page" | "size", string | string[]>>>;
};

/** Orders › Pending carts: customers with items in the cart of this store (ROADMAP.md F-67, F-145d). */
export default function StorePendingCartsPage({ params, searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <OrdersPageFrame>
          <ListPageSkeleton />
        </OrdersPageFrame>
      }
    >
      <PendingCartsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PendingCartsContent({ params, searchParams }: Props) {
  // A missing, deleted or foreign store is a 404 (rule 5).
  const store = await loadStorePageAccess((await params).storeId);
  const lock = await currentOrderLock();
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;
  const query = await searchParams;
  return (
    <OrdersPageFrame>
      <Suspense fallback={<ListPageSkeleton />}>
        <PendingCartsData storeId={store.id} searchParams={query} />
      </Suspense>
    </OrdersPageFrame>
  );
}
