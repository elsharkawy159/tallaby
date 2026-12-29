import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/seller-ui";
import { PageHeaderSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { ListCardSkeleton } from "@/app/[locale]/(main)/_components/home.skeletons";
import { loadProductStorePage, taxonomyScopeOf } from "@/lib/products/product-store.server";
import { countProductsWithoutCategory, loadSellerTaxonomyList } from "./categories-brands.data";
import { BrandManager } from "./categories-brands.client";
import { CategoryManager } from "./category-tree.client";
import type { TaxonomyKind } from "./categories-brands.dto";

/** Shared by the Products › Categories and Products › Brands pages. */

const KEY: Record<TaxonomyKind, "categories" | "brands"> = { category: "categories", brand: "brands" };

type StoreParams = Promise<{ storeId: string }>;

export async function taxonomyPageMetadata(kind: TaxonomyKind): Promise<Metadata> {
  const t = await getTranslations(`categoriesBrands.${KEY[kind]}`);
  return { title: t("pageTitle"), description: t("pageSubtitle") };
}

/** The page frame is in the static shell; the store's list streams under it. */
export function TaxonomyPage({ kind, params }: { kind: TaxonomyKind; params: StoreParams }) {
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
        <TaxonomyContent kind={kind} params={params} />
      </Suspense>
    </PageContainer>
  );
}

/**
 * The URL store is checked against the session first; the list is the store's
 * (the seller's one list until the catalog split, F-87d). The client sends the
 * same store id back with every action, and the server checks it again.
 */
async function TaxonomyContent({ kind, params }: { kind: TaxonomyKind; params: StoreParams }) {
  const ctx = await loadProductStorePage((await params).storeId, "products.view");
  const scope = taxonomyScopeOf(ctx);
  const [items, noCategoryCount] = await Promise.all([
    loadSellerTaxonomyList(scope, kind),
    kind === "category" ? countProductsWithoutCategory({ scope, inStore: ctx.inStore }) : 0,
  ]);

  return (
    <AccessProvider permissions={ctx.actor.permissions}>
      {kind === "category" ? <CategoryManager initial={{ items, noCategoryCount }} /> : <BrandManager initialItems={items} />}
    </AccessProvider>
  );
}
