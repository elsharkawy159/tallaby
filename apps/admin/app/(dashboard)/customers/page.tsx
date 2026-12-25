import { Suspense } from "react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { AdminPage, PageSkeleton, StatGrid } from "@/components/admin-ui";
import { CustomersNumbers, CustomersList, CustomersViews } from "./customers.data";
import type { CustomersPageProps } from "./customers.types";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/customers");
export const instant = true;

/** Shoppers of every store. URL params: customers.params.ts. */
export default function CustomersPage({ searchParams }: CustomersPageProps) {
  return (
    <AdminPage
      title="Customers"
      description="People who signed up to buy. Guests, who ordered or filled a cart without an account, are under the Account filter."
    >
      <Suspense fallback={<StatsSkeleton />}>
        <CustomersNumbers />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-10 w-full" />}>
        <CustomersViews searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<PageSkeleton />}>
        <CustomersList searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

function StatsSkeleton() {
  return (
    <StatGrid>
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-28 w-full rounded-[14px]" />
      ))}
    </StatGrid>
  );
}
