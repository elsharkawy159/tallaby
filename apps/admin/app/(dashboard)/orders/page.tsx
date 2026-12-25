import { Suspense } from "react";
import { AdminPage, PageSkeleton, RefreshButton, StatGridSkeleton } from "@/components/admin-ui";
import type { RawSearchParams } from "../_components/data-table/search-params";
import { OrdersList, OrdersStats } from "./orders.data";
import { ExportOrdersButton } from "./orders.client";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/orders");
export const instant = true;

interface OrdersPageProps {
  searchParams: Promise<RawSearchParams>;
}

export default function OrdersPage({ searchParams }: OrdersPageProps) {
  return (
    <AdminPage
      title="Orders"
      description="Every order from all stores and the marketplace. Open one to see its items, payment and delivery."
      actions={
        <>
          <ExportOrdersButton />
          <RefreshButton everyMinutes={10} />
        </>
      }
    >
      <Suspense fallback={<StatGridSkeleton />}>
        <OrdersStats />
      </Suspense>
      <Suspense fallback={<PageSkeleton />}>
        <OrdersList searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}
