import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { VendorReviewsData } from "./vendor-reviews.data";
import { VendorReviewsSkeleton } from "./reviews.chunks";

export const instant = true;

export default function ReviewsPage() {
  const t = useTranslations("reviews");
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<VendorReviewsSkeleton />}>
        <VendorReviewsData />
      </Suspense>
    </PageContainer>
  );
}
