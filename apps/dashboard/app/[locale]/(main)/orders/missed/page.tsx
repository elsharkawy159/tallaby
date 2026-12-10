import { Suspense } from "react";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { OrdersLocked } from "@/components/orders/orders-locked";
import { PageContainer } from "@/components/seller-ui";
import { parseLeadRange, parseLeadStatus } from "@workspace/lib/checkout-leads";
import { ListPageSkeleton } from "../orders-page-frame";
import { MissedOrdersData } from "./missed-orders.data";

export const instant = true;

type SearchParams = { range?: string; status?: string };

/** Orders › Not completed: store checkouts that got an address but no order (ROADMAP.md F-03). */
export default function MissedOrdersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <ListPageSkeleton />
        </PageContainer>
      }
    >
      <MissedOrdersContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MissedOrdersContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const lock = await currentOrderLock();
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;
  const params = await searchParams;
  return (
    <PageContainer data-clarity-mask="true">
      <Suspense fallback={<ListPageSkeleton />}>
        <MissedOrdersData
          range={parseLeadRange(params.range)}
          status={parseLeadStatus(params.status)}
        />
      </Suspense>
    </PageContainer>
  );
}
