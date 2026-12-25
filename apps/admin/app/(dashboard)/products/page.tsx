import { Suspense } from "react";
import { AdminPage, PageSkeleton, RefreshButton, StatGridSkeleton } from "@/components/admin-ui";
import type { RawSearchParams } from "../_components/data-table/search-params";
import { ApproveAllAction, ProductsList, ProductsStats } from "./products.data";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/products");
export const instant = true;

interface ProductsPageProps {
  searchParams: Promise<RawSearchParams>;
}

export default function ProductsPage({ searchParams }: ProductsPageProps) {
  return (
    <AdminPage
      title={menuPage("/products").title}
      description="Every product across all stores. The ones waiting for approval come first."
      actions={
        <>
          <Suspense fallback={null}>
            <ApproveAllAction />
          </Suspense>
          <RefreshButton />
        </>
      }
    >
      <Suspense fallback={<StatGridSkeleton />}>
        <ProductsStats />
      </Suspense>
      <Suspense fallback={<PageSkeleton />}>
        <ProductsList searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}
