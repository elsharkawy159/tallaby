import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { VendorReviewsData } from "@/app/[locale]/(main)/reviews/vendor-reviews.data";
import { VendorReviewsSkeleton } from "@/app/[locale]/(main)/reviews/reviews.chunks";

export const instant = true;

type Props = { params: Promise<{ storeId: string }> };

/** Reviews and questions of this store (F-145d; `/reviews` redirects here). */
export default function StoreReviewsPage({ params }: Props) {
  const t = useTranslations("reviews");
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<VendorReviewsSkeleton />}>
        <ReviewsContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function ReviewsContent({ params }: Props) {
  // A missing, deleted or foreign store is a 404 (rule 5), before any review is read.
  // Staff with products.view read here (F-09d); answering needs products.edit.
  const { actor, store } = await loadStorePageAccessFor((await params).storeId, "products.view");
  return (
    <AccessProvider permissions={actor.permissions}>
      <VendorReviewsData storeId={store.id} showEmails={actor.permissions.includes("customers.view")} />
    </AccessProvider>
  );
}
