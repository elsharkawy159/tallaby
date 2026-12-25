import { AdminPage } from "@/components/admin-ui";
import { AffiliateData } from "./affiliate.data";
import type { AffiliatesPageProps } from "./affiliate.types";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/affiliate");
export const instant = true;

/** AffiliateData streams the list inside its own <Suspense>. */
export default function AffiliatePage({ searchParams }: AffiliatesPageProps) {
  return (
    <AdminPage title={menuPage("/affiliate").title} description="The old affiliate program: its accounts, their coupons and what they earned">
      <AffiliateData searchParams={searchParams} />
    </AdminPage>
  );
}
