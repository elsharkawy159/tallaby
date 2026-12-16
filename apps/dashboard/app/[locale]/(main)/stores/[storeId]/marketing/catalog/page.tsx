import type { Metadata } from "next";
import { Suspense } from "react";
import { Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { PageContainer, PageHeader, SectionCard } from "@/components/seller-ui";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { ProductStoreProvider } from "@/app/[locale]/(main)/stores/[storeId]/products/_components/product-store.client";
import { CatalogShareForm } from "@/app/[locale]/(main)/marketing/catalog/catalog-share.client";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalogShare");
  return { title: t("title") };
}

type Props = { params: Promise<{ storeId: string }> };

/**
 * Marketing › Share catalog (ROADMAP.md F-11c, F-145d; `/marketing/catalog` redirects
 * here): a link and a PDF of one category of this store or its newest products, for
 * WhatsApp. Picked products are shared from the products list (select › Share catalog).
 */
export default function StoreCatalogSharePage({ params }: Props) {
  const t = useTranslations("catalogShare");
  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("pageDescription")} />
      <SectionCard icon={Share2} title={t("title")} className="w-full max-w-[640px]">
        <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
          <CatalogShareContent params={params} />
        </Suspense>
      </SectionCard>
    </PageContainer>
  );
}

async function CatalogShareContent({ params }: Props) {
  // A missing, deleted or foreign store is a 404 (rule 5); the share actions check the store again.
  const { store } = await loadStorePageAccessFor((await params).storeId, "marketing.manage");
  return (
    <ProductStoreProvider storeId={store.id}>
      {/* A new store is a new form (its categories, no stale link). */}
      <CatalogShareForm key={store.id} />
    </ProductStoreProvider>
  );
}
