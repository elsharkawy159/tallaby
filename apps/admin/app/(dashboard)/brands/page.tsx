import { Suspense } from "react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { AdminPage, PageSkeleton, StatGridSkeleton } from "@/components/admin-ui";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { AddBrandButton } from "./brands.client";
import { BrandsData } from "./brands.data";
import type { BrandsPageProps } from "./brands.types";

export const metadata = pageMetadata("/brands");
export const instant = true;

export default function BrandsPage({ searchParams }: BrandsPageProps) {
  return (
    <AdminPage
      title={menuPage("/brands").title}
      description="Brands sellers can pick for their products"
      actions={
        <Suspense fallback={<Skeleton className="h-8 w-28 rounded-full" />}>
          <AddBrandButton />
        </Suspense>
      }
    >
      <Suspense
        fallback={
          <>
            <StatGridSkeleton />
            <PageSkeleton />
          </>
        }
      >
        <BrandsData searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}
