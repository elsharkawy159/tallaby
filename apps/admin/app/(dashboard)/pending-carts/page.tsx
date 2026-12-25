import { Suspense } from "react";
import { AdminPage, PageSkeleton, RefreshButton } from "@/components/admin-ui";
import type { RawSearchParams } from "../_components/data-table/search-params";
import { PendingCartsData } from "./pending-carts.data";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/pending-carts");
export const instant = true;

export default function PendingCartsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <AdminPage
      title="Carts"
      description="Carts that have not become an order yet. Open one to see its items and send a WhatsApp reminder."
      actions={<RefreshButton everyMinutes={10} />}
    >
      <Suspense fallback={<PageSkeleton />}>
        <PendingCartsData searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}
