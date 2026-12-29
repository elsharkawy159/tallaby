import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import { loadOrderLock } from "@/lib/auth/require-seller.server";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { OrdersLocked, StaffOrdersLocked } from "@/components/orders/orders-locked";
import { PageContainer } from "@/components/seller-ui";
import { parseLeadRange, parseLeadStatus } from "@workspace/lib/checkout-leads";
import { ListPageSkeleton } from "@/app/[locale]/(main)/orders/orders-page-frame";
import { MissedOrdersData } from "@/app/[locale]/(main)/orders/missed/missed-orders.data";

export const instant = true;

type Props = { params: Promise<{ storeId: string }>; searchParams: Promise<{ range?: string; status?: string }> };

/** Orders › Not completed: store checkouts that got an address but no order (ROADMAP.md F-03, F-145d). */
export default function StoreMissedOrdersPage({ params, searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <ListPageSkeleton />
        </PageContainer>
      }
    >
      <MissedOrdersContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function MissedOrdersContent({ params, searchParams }: Props) {
  // The owner, or staff whose role has orders.view (F-09d); a missing, deleted or foreign store is a 404 (rule 5).
  const { actor, seller, store } = await loadStorePageAccessFor((await params).storeId, "orders.view");
  // The OWNER's lock (seller is the owner's account): staff never see the wallet top-up screen.
  const lock = await loadOrderLock(seller.sellerId);
  if (lock.ordersLocked) return actor.kind === "staff" ? <StaffOrdersLocked /> : <OrdersLocked lock={lock} />;
  const query = await searchParams;
  return (
    <AccessProvider permissions={actor.permissions}>
      <PageContainer data-clarity-mask="true">
        <Suspense fallback={<ListPageSkeleton />}>
          <MissedOrdersData storeId={store.id} range={parseLeadRange(query.range)} status={parseLeadStatus(query.status)} />
        </Suspense>
      </PageContainer>
    </AccessProvider>
  );
}
