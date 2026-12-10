import { Suspense } from "react";
import { PageContainer } from "@/components/seller-ui";
import { PageHeaderSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { ListCardSkeleton } from "@/app/[locale]/(main)/_components/home.skeletons";
import { requireStore } from "@/lib/auth/require-seller.server";
import { loadStorePage } from "@/lib/stores/store-page.server";
import { EarningsSection } from "./earnings.data";
import { parsePage } from "./earnings.lib";

export const instant = true;

type Props = {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
};

/** Store › Tallaby Pay earnings (ROADMAP.md F-100f). Never cached: balances and withdrawals are money (rule 8). */
export default function EarningsPage({ params, searchParams }: Props) {
  return (
    <PageContainer>
      <Suspense
        fallback={
          <>
            <PageHeaderSkeleton />
            <ListCardSkeleton rows={5} />
          </>
        }
      >
        <EarningsContent params={params} searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

async function EarningsContent({ params, searchParams }: Props) {
  const [{ storeId }, { page }] = await Promise.all([params, searchParams]);
  // A missing, deleted or foreign store is a 404 (rule 5).
  const store = await loadStorePage(storeId);
  const { seller } = await requireStore(store.id);

  return (
    <EarningsSection
      sellerId={seller.sellerId}
      storeId={store.id}
      storeName={store.name}
      readOnly={store.status !== "active"}
      page={parsePage(page)}
    />
  );
}
