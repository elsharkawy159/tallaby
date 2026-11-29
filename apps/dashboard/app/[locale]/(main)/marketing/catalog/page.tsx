import type { Metadata } from "next";
import { Share2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader, SectionCard } from "@/components/seller-ui";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { ProductStoreProvider } from "@/app/[locale]/(main)/stores/[storeId]/products/_components/product-store.client";
import { CatalogShareForm } from "./catalog-share.client";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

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
export default async function CatalogSharePage() {
  const [t, { selected }] = await Promise.all([
    getTranslations("catalogShare"),
    getSellerStores(),
  ]);
  const storeId = selected?.id ?? "";
  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("pageDescription")} />
      <SectionCard icon={Share2} title={t("title")} className="w-full max-w-[640px]">
        <ProductStoreProvider storeId={storeId}>
          {/* A new store is a new form (its categories, no stale link). */}
          <CatalogShareForm key={storeId || "none"} />
        </ProductStoreProvider>
      </SectionCard>
    </PageContainer>
  );
}
