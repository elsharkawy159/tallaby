import { Suspense } from "react";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { OrdersLocked } from "@/components/orders/orders-locked";
import { ListPageSkeleton, OrdersPageFrame } from "../orders-page-frame";
import { PendingCartsData } from "./pending-carts.data";

export const instant = true;

type Params = Partial<Record<"page" | "size", string | string[]>>;

/** Orders › Pending carts: customers with items in the cart of a store (ROADMAP.md F-67). */
export default function PendingCartsPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <Suspense
      fallback={
        <OrdersPageFrame>
          <ListPageSkeleton />
        </OrdersPageFrame>
      }
    >
      <PendingCartsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PendingCartsContent({ searchParams }: { searchParams: Promise<Params> }) {
  const lock = await currentOrderLock();
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;
  const params = await searchParams;
  return (
    <OrdersPageFrame>
      <Suspense fallback={<ListPageSkeleton />}>
        <PendingCartsData searchParams={params} />
      </Suspense>
    </OrdersPageFrame>
  );
}
