import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import { loadOrderLock } from "@/lib/auth/require-seller.server";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { OrdersLocked, StaffOrdersLocked } from "@/components/orders/orders-locked";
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
  // The owner, or staff whose role has orders.view (F-09d); a missing, deleted or foreign store is a 404 (rule 5).
  const { actor, seller, store } = await loadStorePageAccessFor((await params).storeId, "orders.view");
  // The OWNER's lock (seller is the owner's account): staff never see the wallet top-up screen.
  const lock = await loadOrderLock(seller.sellerId);
  if (lock.ordersLocked) return actor.kind === "staff" ? <StaffOrdersLocked /> : <OrdersLocked lock={lock} />;
  const query = await searchParams;
  return (
    <AccessProvider permissions={actor.permissions}>
      <OrdersPageFrame>
        <Suspense fallback={<ListPageSkeleton />}>
          <PendingCartsData storeId={store.id} searchParams={query} />
        </Suspense>
      </OrdersPageFrame>
    </AccessProvider>
  );
}
