import type { Metadata } from "next";
import { Suspense } from "react";
import { Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { PageContainer, PageHeader, SectionCard } from "@/components/seller-ui";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { ProductStoreProvider } from "@/app/[locale]/(main)/stores/[storeId]/products/_components/product-store.client";
import { CatalogShareForm } from "./catalog-share.client";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalogShare");
  return { title: t("title") };
}

/**
 * Marketing › Share catalog (ROADMAP.md F-11c): a link and a PDF of one store
 * category or the newest products, for WhatsApp. Picked products are shared
 * from the products list (select › Share catalog). The store is the sidebar's
 * active one (stores are separate; switching it refreshes the page).
 */
export default function CatalogSharePage() {
  const t = useTranslations("catalogShare");
  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("pageDescription")} />
      <SectionCard icon={Share2} title={t("title")} className="w-full max-w-[640px]">
        <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
          <CatalogShareContent />
        </Suspense>
      </SectionCard>
    </PageContainer>
  );
}

async function CatalogShareContent() {
  const { selected } = await getSellerStores();
  const storeId = selected?.id ?? "";
  return (
    <ProductStoreProvider storeId={storeId}>
      {/* A new store is a new form (its categories, no stale link). */}
      <CatalogShareForm key={storeId || "none"} />
    </ProductStoreProvider>
  );
}
