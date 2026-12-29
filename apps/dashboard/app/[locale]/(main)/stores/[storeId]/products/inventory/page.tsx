import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/seller-ui";
import { PageHeaderSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { ListCardSkeleton } from "@/app/[locale]/(main)/_components/home.skeletons";
import { loadProductStorePage } from "@/lib/products/product-store.server";
import { getProductInventory, listLowStock } from "./inventory.data";
import { selectedProductParam } from "./inventory.lib";
import { InventoryPage } from "./inventory.client";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("products.inventory");
  return { title: t("pageTitle"), description: t("subtitle") };
}

type Props = {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<{ product?: string | string[] }>;
};

/** Products › Inventory (0125, ROADMAP.md F-10c): low stock, quick restock, stock history. */
export default function ProductInventoryPage({ params, searchParams }: Props) {
  return (
    <PageContainer>
      <Suspense
        fallback={
          <>
            <PageHeaderSkeleton />
            <ListCardSkeleton rows={6} />
          </>
        }
      >
        <ProductInventoryContent params={params} searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

async function ProductInventoryContent({ params, searchParams }: Props) {
  // The URL store's stock only (F-87c slice 2); a foreign or forged store is a 404.
  const { actor, seller, inStore } = await loadProductStorePage((await params).storeId, "products.view");
  const locale = (await getLocale()) === "en" ? "en" : "ar";
  const productId = selectedProductParam((await searchParams).product);

  const [lowStock, selected] = await Promise.all([
    listLowStock(seller.sellerId, inStore, locale),
    productId ? getProductInventory(seller.sellerId, inStore, seller.userId, productId, locale) : Promise.resolve(null),
  ]);

  return (
    <AccessProvider permissions={actor.permissions}>
      <InventoryPage lowStock={lowStock} selected={selected} />
    </AccessProvider>
  );
}
