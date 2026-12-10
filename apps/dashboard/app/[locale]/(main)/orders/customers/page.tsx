import { Suspense } from "react";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { OrdersLocked } from "@/components/orders/orders-locked";
import { PageContainer } from "@/components/seller-ui";
import { ListPageSkeleton } from "../orders-page-frame";
import { CustomersData } from "./customers.data";

export const instant = true;

type Params = Record<"q" | "filter" | "sort" | "tag" | "page" | "size", string | string[] | undefined>;

/** Orders › Customers: one row per customer of a store, from its orders (ROADMAP.md F-01). */
export default function CustomersPage({ searchParams }: { searchParams: Promise<Partial<Params>> }) {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <ListPageSkeleton />
        </PageContainer>
      }
    >
      <CustomersContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CustomersContent({ searchParams }: { searchParams: Promise<Partial<Params>> }) {
  const lock = await currentOrderLock();
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;
  const params = await searchParams;
  return (
    <PageContainer data-clarity-mask="true">
      <Suspense fallback={<ListPageSkeleton />}>
        <CustomersData searchParams={params} />
      </Suspense>
    </PageContainer>
  );
}
