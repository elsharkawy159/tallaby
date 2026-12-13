import type { Metadata } from "next";
import { knownStorefrontSort } from "@/lib/store-site/featured-sort.lib";
import { cn } from "@workspace/ui/lib/utils";
import { JsonLd } from "@/components/seo/json-ld";
import { storeHomeMetadata, storeStructuredData } from "@/lib/store-seo/store-seo.lib";
import { withSeoLanguages } from "@/lib/storefront-languages.server";
import type { StoreQuery } from "@/components/store-page/store-products";
import { getStorefrontCategories, resolveStorefront, storeCategoryLabel } from "@/lib/storefront.server";
import { StorefrontHero } from "./_components/storefront-hero";
import { CategoryCircles } from "./_components/category-circles";
import { SubCategoryGrid } from "./_components/sub-category-grid";
import { StorefrontCatalog } from "./_components/storefront-catalog";
import s from "./storefront.module.css";
import { StoreSitePage } from "./_components/store-site";
import { getStorefrontSite } from "@/lib/store-site/preview.server";
import { isStoreOfflineForRequest } from "@/lib/store-site/offline.server";
import { getStorefrontBrands } from "@/lib/store-site/store-data.server";
import { landingSubCategories, listsAllOfMainCategory } from "@/lib/store-site/category-landing.lib";
import { pickStoreBrand } from "@/lib/store-site/store-brands.lib";

type StorefrontPageProps = {
  params: Promise<{ locale: string; subdomain: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const one = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() || undefined;

/** The SEO text the seller wrote for the home page in Website › Pages. */
export async function generateMetadata({ params }: StorefrontPageProps): Promise<Metadata> {
  const { locale, subdomain } = await params;
  const store = await resolveStorefront(subdomain);
  if (await isStoreOfflineForRequest(store)) return {};
  const { site } = await getStorefrontSite(store.id, store.storeId, store.subdomain);
  const home = site?.pages.find((page) => page.isHome);
  return storeHomeMetadata(await withSeoLanguages(store), locale, home?.seo, storeCategoryLabel(store, locale));
}

export default async function StorefrontPage({ params, searchParams }: StorefrontPageProps) {
  const { locale, subdomain } = await params;
  const sp = await searchParams;
  const store = await resolveStorefront(subdomain);
  // Website offline: the layout shows the offline page instead.
  if (await isStoreOfflineForRequest(store)) return null;
  // `?brand=` arrives from /products on a store without a builder site; an unknown key is ignored.
  const [categories, brands] = await Promise.all([
    getStorefrontCategories(store.id, store.storeId),
    one(sp.brand) ? getStorefrontBrands(store.id, store.storeId) : [],
  ]);
  const brand = pickStoreBrand(brands, one(sp.brand));

  const query: StoreQuery = {
    category: categories.some((c) => c.key === one(sp.category)) ? one(sp.category) : undefined,
    brand: brand?.id,
    // `q` arrives from marketplace search links redirected here.
    search: (one(sp.search) ?? one(sp.q))?.slice(0, 100),
    sort: knownStorefrontSort(one(sp.sort)),
    page: Math.max(1, Math.floor(Number(one(sp.page)) || 1)),
  };
  query.all = listsAllOfMainCategory(categories, query, one(sp.view));

  // A published builder site renders its own home page (P5-01); in preview, the draft (P4-08).
  const { site } = await getStorefrontSite(store.id, store.storeId, store.subdomain);
  const home = site?.pages.find((page) => page.isHome);
  const identity = <JsonLd data={storeStructuredData(store, locale)} />;
  if (site && home) {
    return (
      <>
        {identity}
        <StoreSitePage store={store} site={site} page={home} locale={locale} productPage={query.page} />
      </>
    );
  }

  // A category that holds others shows those; any other, its products (F-95e, F-125).
  const openCategory = categories.find((c) => c.key === query.category);
  const subCategories = landingSubCategories(categories, query);

  return (
    <>
      {identity}
      <StorefrontHero store={store} />
      <div className={cn(s.wrap, "space-y-10 py-10 md:space-y-14 md:py-14")}>
        <CategoryCircles categories={categories} query={query} storeDefault={store.defaultLocale} />
        {openCategory && subCategories.length > 0 ? (
          <SubCategoryGrid category={openCategory} subCategories={subCategories} categories={categories} locale={locale} storeDefault={store.defaultLocale} />
        ) : (
          <StorefrontCatalog
            sellerId={store.id}
            storeId={store.storeId}
            locale={locale}
            categories={categories}
            query={query}
            brand={brand}
            storeDefault={store.defaultLocale}
          />
        )}
      </div>
    </>
  );
}
