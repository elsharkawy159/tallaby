import { Suspense } from "react";
import { AdminPage, PageSkeleton, StatGridSkeleton } from "@/components/admin-ui";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { AffiliateList, AffiliateNumbers } from "./affiliate.data";
import type { AffiliatesPageProps } from "./affiliate.types";

export const metadata = pageMetadata("/affiliate");
export const instant = true;

export default function AffiliatePage({ searchParams }: AffiliatesPageProps) {
  return (
    <AdminPage title={menuPage("/affiliate").title} description="The old affiliate program: its accounts, their coupons and what they earned">
      <Suspense fallback={<StatGridSkeleton />}>
        <AffiliateNumbers />
      </Suspense>
      <Suspense fallback={<PageSkeleton />}>
        <AffiliateList searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}
