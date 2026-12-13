import { Suspense } from "react";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { loadStorePageAccess } from "@/lib/stores/store-page.server";
import { OrdersLocked } from "@/components/orders/orders-locked";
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
  // A missing, deleted or foreign store is a 404 (rule 5).
  const store = await loadStorePageAccess((await params).storeId);
  const lock = await currentOrderLock();
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;
  const query = await searchParams;
  return (
    <PageContainer data-clarity-mask="true">
      <Suspense fallback={<ListPageSkeleton />}>
        <MissedOrdersData storeId={store.id} range={parseLeadRange(query.range)} status={parseLeadStatus(query.status)} />
      </Suspense>
    </PageContainer>
  );
}
