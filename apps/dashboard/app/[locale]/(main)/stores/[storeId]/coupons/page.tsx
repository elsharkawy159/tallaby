import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import { PageContainer } from "@/components/seller-ui";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { CouponsData } from "@/app/[locale]/(main)/coupons/_components/coupons.data";
import { CouponsSkeleton } from "@/app/[locale]/(main)/coupons/_components/coupons.skeleton";

export const instant = true;

type Props = { params: Promise<{ storeId: string }> };

/** Coupons of this store plus the "All stores" ones (ROADMAP.md F-87k, F-145d; `/coupons` redirects here). */
export default function StoreCouponsPage({ params }: Props) {
  return (
    <PageContainer>
      <Suspense fallback={<CouponsSkeleton />}>
        <CouponsContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function CouponsContent({ params }: Props) {
  // A missing, deleted or foreign store is a 404 (rule 5), before any coupon is read.
  const { actor, store } = await loadStorePageAccessFor((await params).storeId, "marketing.view");
  return (
    <AccessProvider permissions={actor.permissions}>
      <CouponsData storeId={store.id} />
    </AccessProvider>
  );
}
