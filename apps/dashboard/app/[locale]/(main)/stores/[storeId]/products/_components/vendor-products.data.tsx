import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { getLocale } from "next-intl/server";
import { requireSeller } from "@/lib/auth/require-seller.server";
import type { TaxonomyScope } from "@workspace/lib/stores/scope/server";
import { loadProductStorePage, taxonomyScopeOf } from "@/lib/products/product-store.server";
import { loadProductLinkStores, productStoreLinks } from "./product-store-links.data";
import { ProductViewsProvider } from "./product-views.client";
import { loadProductViewStats } from "./product-views.data";
import {
  countSellerProductsByTab,
  listSellerProductCategories,
  listSellerProductsPage,
} from "./products-list.query";
import { PRODUCTS_PAGE_SIZE_COOKIE, parseProductsFilters, type ProductsListFilters } from "./products-view.lib";
import { VendorProductsSection } from "./vendor-products.section";

/** The account, the store and its product condition every read below takes. */
async function loadListScope(storeId: string | null) {
  if (storeId === null) {
    const { sellerId } = await requireSeller();
    // No store yet: the account catalog and the seller's own category list.
    return { sellerId, inStore: undefined, permissions: null, taxonomy: { sellerId, storeId: null, catalogSplit: false } satisfies TaxonomyScope };
  }
  const ctx = await loadProductStorePage(storeId, "products.view");
  return { sellerId: ctx.seller.sellerId, inStore: ctx.inStore, permissions: ctx.actor.permissions, taxonomy: taxonomyScopeOf(ctx) };
}

/**
 * The products list of one store (ROADMAP.md F-87c slice 2): `storeId` is the
 * URL segment, checked against the session (a foreign or forged store is a
 * 404), and every read takes its `productInStore(…, managed)` condition.
 * `storeId: null` is only the old `/products` page of a seller with no store
 * yet, which lists the account catalog as it always did.
 *
 * No database read is awaited here: the title, tabs and toolbar show at once,
 * and the counts, categories and rows stream in as each one is ready.
 */
export async function VendorProductsData({
  storeId,
  searchParams,
}: {
  storeId: string | null;
  searchParams: Partial<Record<keyof ProductsListFilters, string | string[] | undefined>>;
}) {
  const [locale, cookieStore] = await Promise.all([getLocale(), cookies()]);
  const filters = parseProductsFilters(searchParams, cookieStore.get(PRODUCTS_PAGE_SIZE_COOKIE)?.value);

  // Every read of products waits for the store check. The link stores are the session's own, so they load beside it.
  const scope = loadListScope(storeId);
  const linkStores = loadProductLinkStores(storeId);
  // `scope` is awaited first below, so its 404 or sign-in redirect wins over this one's plain error.
  linkStores.catch(() => {});

  const counts = scope.then((s) => countSellerProductsByTab(s.sellerId, s.inStore));
  const categories = scope.then((s) => listSellerProductCategories(s.taxonomy, s.inStore, locale));
  const page = scope.then((s) => listSellerProductsPage(s.sellerId, s.inStore, filters, locale));
  const list = page.then(async ({ products, ...paging }) => {
    const links = await productStoreLinks(
      products.map((p) => ({ id: p.id, slug: p.slug ?? null })),
      await linkStores,
    );
    return { ...paging, products: products.map((p) => ({ ...p, storeUrl: links.get(p.id) ?? null })) };
  });
  // GA4 views stream into the table cells (F-15b), after the rows.
  const viewStats = page.then(({ products }) => loadProductViewStats(storeId, products.map((p) => p.id)));

  return (
    <AccessProvider permissions={orNull(scope.then((s) => s.permissions))}>
      <ProductViewsProvider stats={orNull(viewStats)}>
        <VendorProductsSection
          filters={filters}
          counts={orNull(counts)}
          categories={orNull(categories)}
          list={orNull(list)}
        />
      </ProductViewsProvider>
      <Suspense fallback={null}>
        <ReadErrors reads={[list, counts, categories]} />
      </Suspense>
    </AccessProvider>
  );
}

/** For the client: a failed read is null there, as `ReadErrors` already replaces the page. */
const orNull = <T,>(read: Promise<T>): Promise<T | null> => read.catch(() => null);

/** Throws what a read threw, on the server: the store check's 404 or redirect, or the error page. */
async function ReadErrors({ reads }: { reads: Promise<unknown>[] }) {
  await Promise.all(reads);
  return null;
}
