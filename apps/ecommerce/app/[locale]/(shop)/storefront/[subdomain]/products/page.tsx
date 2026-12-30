import { taxonomyName } from "@workspace/lib/i18n/taxonomy-name";
import { categoryTexts } from "@workspace/lib/store-sites/category-page-text";
import type { Metadata } from "next";
import { knownStorefrontSort } from "@/lib/store-site/featured-sort.lib";
import { redirect } from "next/navigation";
import { storeLocalePath } from "@workspace/lib/storefront";
import { getTranslations } from "next-intl/server";
import { catalogSection } from "@workspace/store-sections/catalog-section";
import { SITE_ROOT_CLASS } from "@workspace/store-sections/render";
import { shopFiltersLayout } from "@workspace/lib/stores/shop-filters";
import { cn, getPublicUrl } from "@workspace/ui/lib/utils";
import { STORE_PAGE_SIZE, storeQueryHref, type StoreQuery } from "@/components/store-page/store-products";
import { getStorefrontCategories, resolveStorefront, storeCategoryFilter } from "@/lib/storefront.server";
import { readRenderSwitch } from "@/lib/platform-switches.server";
import { isPastLastCatalogPage } from "@/lib/store-site/catalog-page.server";
import { getStorefrontSite } from "@/lib/store-site/preview.server";
import { getStorefrontBrands } from "@/lib/store-site/store-data.server";
import { landingSubCategories, listsAllOfMainCategory } from "@/lib/store-site/category-landing.lib";
import { splitBrandPicks, storeBrandName } from "@/lib/store-site/store-brands.lib";
import { parseShopFilters } from "@/lib/store-site/shop-filters.lib";
import { isStoreOfflineForRequest, isSubdomainOfflineForRequest, STORE_OFFLINE_METADATA } from "@/lib/store-site/offline.server";
import { shareDescription, storeCatalogSeo, storePageMetadata } from "@/lib/store-seo/store-seo.lib";
import { withSeoLanguages } from "@/lib/storefront-languages.server";
import { ShopCatalog, type CatalogColumnCount } from "../_components/shop-catalog";
import { SubCategoryGrid } from "../_components/sub-category-grid";
import { StoreSiteProductGrid, StoreTemplatePage } from "../_components/store-site";
import { DefaultProductGrid } from "../_components/storefront-catalog";
import { storeFontVariables, storefrontFont } from "../_components/storefront-font";
import s from "../storefront.module.css";

type StoreProductsPageProps = {
  params: Promise<{ locale: string; subdomain: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined;

/**
 * The address's brand and filters. Brands are read only when the address has
 * one; an unknown id (another store's too) is ignored.
 */
async function readPicks(store: { id: string; storeId: string }, sp: Awaited<StoreProductsPageProps["searchParams"]>) {
  const filters = parseShopFilters(sp);
  return splitBrandPicks(filters.brands.length ? await getStorefrontBrands(store.id, store.storeId) : [], filters);
}

export async function generateMetadata({ params, searchParams }: StoreProductsPageProps): Promise<Metadata> {
  const { locale, subdomain } = await params;
  if (await isSubdomainOfflineForRequest(subdomain)) return STORE_OFFLINE_METADATA;
  const sp = await searchParams;
  const [store, t] = await Promise.all([resolveStorefront(subdomain), getTranslations({ locale, namespace: "storefront" })]);
  const [categories, { brand, filters }] = await Promise.all([getStorefrontCategories(store.id, store.storeId), readPicks(store, sp)]);
  const active = categories.find((c) => c.key === one(sp.category));
  const categoryName = active ? taxonomyName(active, locale, store.defaultLocale) : null;
  // The seller's own search texts for the category (F-165), in this page's language.
  const texts = categoryTexts(active?.pageText, locale);
  const brandName = brand ? storeBrandName(brand, locale, store.defaultLocale) : null;
  const state = {
    category: active?.key,
    brand: brand?.id,
    filters,
    search: one(sp.search) ?? one(sp.q),
    sort: knownStorefrontSort(one(sp.sort)),
    page: Math.max(1, Math.floor(Number(one(sp.page)) || 1)),
  };
  const { path, noindex } = storeCatalogSeo({ ...state, all: listsAllOfMainCategory(categories, state, one(sp.view)) });
  const emptyPage = await isPastLastCatalogPage({
    sellerId: store.id,
    storeId: store.storeId,
    locale,
    storeDefault: store.defaultLocale,
    storeCategory: active ? storeCategoryFilter(active, categories) : undefined,
    query: state,
    pageSize: STORE_PAGE_SIZE,
  });
  // A preview keeps the layout's noindex: the key is only set here when true.
  return storePageMetadata(await withSeoLanguages(store), locale, {
    paths: path,
    title: categoryName && brandName ? `${brandName} · ${categoryName}` : brandName || texts.seoTitle || categoryName || t("productsHeading"),
    description: brandName
      ? t("brandMetaDescription", { brand: brandName, store: store.displayName })
      : categoryName
        ? texts.seoDescription || shareDescription(texts.description) || t("categoryMetaDescription", { category: categoryName, store: store.displayName })
        : t("catalogMetaDescription", { store: store.displayName }),
    image: active?.coverImage ?? (brand?.logoUrl ? getPublicUrl(brand.logoUrl, "sellers") || null : null),
    noindex: noindex || emptyPage,
  });
}

/**
 * The store's full catalog at /products (storefront templates, 2026-10-19):
 * search, filters (F-154), sort and pages, inside the published site's
 * header and footer, so builder sites have a shop page their menus, category
 * cards and "View all" links can open. A store without a builder site keeps
 * its catalog on the home page, so /products goes there with the same filters.
 */
export default async function StoreProductsPage({ params, searchParams }: StoreProductsPageProps) {
  const { locale, subdomain } = await params;
  const sp = await searchParams;
  const store = await resolveStorefront(subdomain);
  // Website offline: the layout shows the offline page instead.
  if (await isStoreOfflineForRequest(store)) return null;
  const [categories, { brand, filters }] = await Promise.all([getStorefrontCategories(store.id, store.storeId), readPicks(store, sp)]);

  const query: StoreQuery = {
    category: categories.some((c) => c.key === one(sp.category)) ? one(sp.category) : undefined,
    brand: brand?.id,
    filters,
    search: (one(sp.search) ?? one(sp.q))?.slice(0, 100),
    sort: knownStorefrontSort(one(sp.sort)),
    page: Math.max(1, Math.floor(Number(one(sp.page)) || 1)),
  };
  query.all = listsAllOfMainCategory(categories, query, one(sp.view));

  const { site } = await getStorefrontSite(store.id, store.storeId, store.subdomain);
  if (!site) {
    // The classic storefront's home is its catalog. It has no filters, only one brand.
    const classic: StoreQuery = { ...query, brand: query.brand ?? filters?.brands[0], filters: undefined };
    classic.all = listsAllOfMainCategory(categories, classic, one(sp.view));
    redirect(`${storeQueryHref(storeLocalePath(locale, "/", store.defaultLocale), classic)}#products`);
  }
  // A category that holds others shows those; any other, its products (F-95e, F-125).
  const openCategory = categories.find((c) => c.key === query.category);
  const subCategories = landingSubCategories(categories, query);
  if (openCategory && subCategories.length > 0) {
    return (
      <div className={cn(s.wrap, "py-10 md:py-14")}>
        <SubCategoryGrid category={openCategory} subCategories={subCategories} categories={categories} locale={locale} basePath="/products" storeDefault={store.defaultLocale} />
      </div>
    );
  }

  // Products in the template's own card: the theme's card file, else that of the home page's first product list, tree or Liquid.
  const [code, themeFiles] = await Promise.all([readRenderSwitch("code_sections"), readRenderSwitch("theme_files")]);
  const card = (columns: CatalogColumnCount) => catalogSection(site.pages, { columns, code, theme: themeFiles ? site.theme : null });
  const list = card(4)?.componentTree?.[0]?.children[0];

  const catalog = (
    <ShopCatalog
      sellerId={store.id}
      storeId={store.storeId}
      locale={locale}
      categories={categories}
      query={query}
      basePath="/products"
      brand={brand}
      storeDefault={store.defaultLocale}
      layout={shopFiltersLayout(store.shopFilters, store.templateKey)}
      currencyLabel={store.currencyLabel}
      fontClassName={cn(storefrontFont.variable, SITE_ROOT_CLASS, storeFontVariables)}
      resizableCards={list?.breakpointStyles?.mobile?.columns !== 1}
      renderProducts={(rows, columns) => {
        const grid = card(columns);
        const fallback = <DefaultProductGrid rows={rows} columns={columns} />;
        return grid ? <StoreSiteProductGrid store={store} site={site} locale={locale} instance={grid} rows={rows} fallback={fallback} /> : fallback;
      }}
    />
  );
  // The theme's own page (F-148): a search has one of its own, or the catalog's.
  const t = await getTranslations("storefront");
  const info = {
    title: (openCategory && taxonomyName(openCategory, locale, store.defaultLocale)) || (brand && storeBrandName(brand, locale, store.defaultLocale)) || t("productsHeading"),
    description: categoryTexts(openCategory?.pageText, locale).description,
    image: openCategory?.coverImage,
  };
  const themed = (kind: "search" | "collection") => StoreTemplatePage({ store, site, locale, kind, path: "/products", part: <div className="space-y-10 md:space-y-12">{catalog}</div>, info });
  const page = (query.search && (await themed("search"))) || (await themed("collection"));
  return page || <div className={cn(s.wrap, "space-y-10 py-10 md:space-y-12 md:py-14")}>{catalog}</div>;
}
