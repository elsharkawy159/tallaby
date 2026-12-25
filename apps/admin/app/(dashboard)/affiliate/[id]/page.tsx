import { Suspense } from "react";
import { AffiliateDetailData } from "./affiliate-detail.data";
import { AffiliateDetailSkeleton } from "./affiliate-detail.skeleton";
import type { AffiliateDetailPageProps } from "./affiliate-detail.types";

export const metadata = { title: "Affiliate" };
export const instant = true;

export default function AffiliateDetailPage({
  params,
}: AffiliateDetailPageProps) {
  return (
    <Suspense fallback={<AffiliateDetailSkeleton />}>
      <AffiliateDetailPageContent params={params} />
    </Suspense>
  );
}

async function AffiliateDetailPageContent({
  params,
}: AffiliateDetailPageProps) {
  const { id } = await params;

  return <AffiliateDetailData affiliateId={id} />;
}
