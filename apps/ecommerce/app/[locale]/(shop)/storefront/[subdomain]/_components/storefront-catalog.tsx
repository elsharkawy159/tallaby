import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PackageSearch, Search, X } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import { taxonomyName } from "@workspace/lib/i18n/taxonomy-name";
import ProductCard from "@/components/product-page/ProductCard";
import ProductsSorting from "@/components/products-list/ProductsSorting";
import {
  STORE_PAGE_SIZE,
  StorePagination,
  storeQueryHref,
  type StoreQuery,
} from "@/components/store-page/store-products";
import { ProductsGridSkeleton } from "@/components/home/products-grid.skeleton";
import type { ProductCardProps } from "@/components/product";
import { crawlRel } from "@/lib/store-seo/crawl-rel.lib";
import { storeCategoryFilter, type StorefrontCategory } from "@/lib/storefront.server";
import type { StoreCategoryFilter } from "@workspace/lib/store-sites/catalog-data";
import { readCatalogPage } from "@/lib/store-site/catalog-page.server";
import { CATEGORY_VIEW_ALL, categoryChips, isCategoryLanding } from "@/lib/store-site/category-landing.lib";
import { categoryMoveFilters, shopFilterParams } from "@/lib/store-site/shop-filters.lib";
import { storeBrandName } from "@/lib/store-site/store-brands.lib";
import type { StorefrontBrand } from "@/lib/store-site/store-data.server";
import { CategoryBreadcrumb } from "./category-breadcrumb";
import { CategoryDescription } from "./category-description";
import s from "../storefront.module.css";

export async function StorefrontCatalog({
  sellerId,
  storeId,
  locale,
  categories,
  query,
  basePath = "/",
  brand,
  storeDefault,
}: {
  sellerId: string;
  /** The store host's store: only the products it shows are listed (F-87c). */
  storeId: string;
  locale: string;
  categories: StorefrontCategory[];
  query: StoreQuery;
  /** The page pagination and "clear filters" link to (the classic home, or /products). */
  basePath?: string;
  /** The `?brand=` brand, already checked against this store's brands (`pickStoreBrand`); `query.brand` is its id. */
  brand?: StorefrontBrand;
  /** The store's default language, read by a store language other than Arabic and English (F-144a). */
  storeDefault?: string;
}) {
  const t = await getTranslations("storefront");
  const active = categories.find((c) => c.key === query.category);
  const brandName = brand ? storeBrandName(brand, locale, storeDefault) : "";

  return (
    <section id="products" className="scroll-mt-20">
      <CatalogHeader locale={locale} categories={categories} query={query} basePath={basePath} brand={brand} storeDefault={storeDefault} />

      {brand && (
        // The active brand (owner, 2026-12-02): its name, and a way back to every brand's products.
        <div className="-mt-2 mb-6 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-(--sf-muted)">{t("brandFilterLabel")}</span>
          <Link
            href={storeQueryHref(basePath, { ...query, brand: undefined, page: 1 })}
            scroll={false}
            aria-label={t("brandFilterClear", { brand: brandName })}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-(--sf-brand) bg-(--sf-brand) px-4 font-medium text-(--sf-brand-ink) transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--sf-brand) focus-visible:ring-offset-2 motion-reduce:transition-none"
          >
            {brandName}
            <X className="size-3.5" aria-hidden />
          </Link>
        </div>
      )}

      <SubCategoryChips locale={locale} categories={categories} query={query} basePath={basePath} brandId={brand?.id} storeDefault={storeDefault} />

      <Suspense key={JSON.stringify(query)} fallback={<ProductsGridSkeleton />}>
        <CatalogGrid
          sellerId={sellerId}
          storeId={storeId}
          locale={locale}
          storeDefault={storeDefault}
          storeCategory={active ? storeCategoryFilter(active, categories) : undefined}
          query={query}
          basePath={basePath}
        />
      </Suspense>
    </section>
  );
}

type CatalogPartProps = {
  locale: string;
  categories: StorefrontCategory[];
  query: StoreQuery;
  basePath: string;
  storeDefault?: string;
};

/** The catalog's breadcrumb, heading, search and sort (the classic home and /products). */
export async function CatalogHeader({ locale, categories, query, basePath, brand, storeDefault }: CatalogPartProps & { brand?: StorefrontBrand }) {
  const t = await getTranslations("storefront");
  const tStores = await getTranslations("pages.stores");
  const active = categories.find((c) => c.key === query.category);
  const brandName = brand ? storeBrandName(brand, locale, storeDefault) : "";
  const heading = active
    ? (taxonomyName(active, locale, storeDefault) ?? "")
    : brandName || t("productsHeading");
  const Heading = basePath === "/" ? "h2" : "h1";

  return (
    <>
      <CategoryBreadcrumb categoryKey={active?.key} categories={categories} locale={locale} storeDefault={storeDefault} basePath={basePath} scroll={basePath !== "/"} className="mb-3" />
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        {/* The catalog is the page's main heading on /products; on the classic home the hero has it. */}
        <Heading className={s.sectionTitle}>{heading}</Heading>
        <div className="flex flex-col gap-2 sm:flex-row">
          <form role="search" className="relative sm:w-72">
            {query.category && <input type="hidden" name="category" value={query.category} />}
            {query.all && <input type="hidden" name="view" value={CATEGORY_VIEW_ALL} />}
            {brand && <input type="hidden" name="brand" value={brand.id} />}
            {query.filters && shopFilterParams(query.filters).map(([name, value]) => <input key={`${name}=${value}`} type="hidden" name={name} value={value} />)}
            {query.sort && <input type="hidden" name="sort" value={query.sort} />}
            <label htmlFor="storefront-search" className="sr-only">
              {t("searchPlaceholder")}
            </label>
            <Input
              id="storefront-search"
              type="search"
              name="search"
              defaultValue={query.search}
              placeholder={t("searchPlaceholder")}
              className="h-10 rounded-full bg-(--sf-shelf) pe-11 border-transparent focus-visible:border-(--sf-brand)"
            />
            <Button
              type="submit"
              size="icon"
              variant="ghost"
              className="absolute end-1 top-1/2 size-8 -translate-y-1/2 rounded-full"
            >
              <Search className="size-4" aria-hidden />
              <span className="sr-only">{tStores("searchSubmit")}</span>
            </Button>
          </form>
          <Suspense>
            <ProductsSorting featured={Boolean(active?.sellerCategoryId)} />
          </Suspense>
        </div>
      </div>
      {active && isCategoryLanding(query) && <CategoryDescription category={active} locale={locale} />}
    </>
  );
}

/** A category that holds others lists those; any other, its siblings (F-95, F-125). */
export async function SubCategoryChips({ locale, categories, query, basePath, brandId, storeDefault, className }: CatalogPartProps & { brandId?: string; className?: string }) {
  const t = await getTranslations("storefront");
  const active = categories.find((c) => c.key === query.category);
  const chips = categoryChips(active?.key, categories);
  if (!chips) return null;
  const name = (c: StorefrontCategory) => taxonomyName(c, locale, storeDefault) ?? "";

  return (
    <nav aria-label={t("subCategoriesLabel")} className={cn("-mt-2 mb-6", className)}>
      <ul className="flex flex-wrap gap-2">
        {[chips.all, ...chips.categories].map((category) => {
          const current = category.key === active?.key;
          const all = category.key === chips.all.key;
          // One that holds others opens on them: a kept sort or filter would list its products instead.
          const listsProducts = all || !category.childKeys.length;
          const sort = listsProducts ? query.sort : undefined;
          const filters = listsProducts ? categoryMoveFilters(query.filters) : undefined;
          const href = storeQueryHref(basePath, { sort, brand: brandId, filters, category: category.key, all });
          return (
            <li key={category.key}>
              <Link
                href={href}
                rel={crawlRel(href)}
                scroll={false}
                aria-current={current ? "true" : undefined}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--sf-brand) motion-reduce:transition-none",
                  current
                    ? "border-(--sf-brand) bg-(--sf-brand) text-(--sf-brand-ink)"
                    : "border-(--sf-line) bg-(--sf-paper) text-(--sf-ink) hover:border-(--sf-brand) hover:text-(--sf-brand)",
                )}
              >
                {all ? t("allInCategory", { category: name(category) }) : name(category)}
                <span className={cn("tabular-nums text-xs", current ? "opacity-80" : "text-(--sf-muted)")}>{category.productCount}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** A page of products (`getProducts` rows) in the platform's own card, for a site without one. */
export function DefaultProductGrid({ rows, columns = 4 }: { rows: readonly unknown[]; columns?: 3 | 4 }) {
  return (
    <div data-product-grid="" className={cn("grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5", columns === 4 && "lg:grid-cols-4")}>
      {(rows as ProductCardProps[]).map((product) => (
        <ProductCard key={product.id} {...product} />
      ))}
    </div>
  );
}

/** No products listed: with `clearHref`, because of what the shopper picked. */
export async function CatalogEmpty({ clearHref }: { clearHref?: string }) {
  const tStores = await getTranslations("pages.stores");
  return (
    <div className="flex flex-col items-center rounded-[min(var(--sf-radius,24px),24px)] bg-(--sf-shelf) px-6 py-16 text-center">
      <PackageSearch className="mb-3 size-10 text-(--sf-muted)" aria-hidden />
      <p className="text-(--sf-muted)">
        {clearHref ? tStores("noMatches") : tStores("noProducts")}
      </p>
      {clearHref && (
        <Button asChild variant="outline" className="mt-4 rounded-[min(var(--sf-radius,999px),999px)]">
          <Link href={clearHref}>{tStores("clearFilters")}</Link>
        </Button>
      )}
    </div>
  );
}

async function CatalogGrid({
  sellerId,
  storeId,
  locale,
  storeCategory,
  query: asked,
  basePath,
  storeDefault,
}: {
  sellerId: string;
  storeId: string;
  locale: string;
  storeDefault?: string;
  storeCategory?: StoreCategoryFilter;
  query: StoreQuery;
  basePath: string;
}) {
  const tStores = await getTranslations("pages.stores");
  const { products, total, query } = await readCatalogPage({ sellerId, storeId, locale, storeDefault, storeCategory, query: asked, pageSize: STORE_PAGE_SIZE });
  const totalPages = Math.ceil(total / STORE_PAGE_SIZE);
  const filtered = Boolean(query.category || query.brand || query.filters || query.search || query.page > 1);

  if (products.length === 0) {
    return <CatalogEmpty clearHref={filtered ? storeQueryHref(basePath, { sort: query.sort }) : undefined} />;
  }

  return (
    <>
      <p className="mb-4 text-sm text-(--sf-muted)" aria-live="polite">
        {tStores("resultsCount", { count: total })}
        {query.search && <> {tStores("resultsFor", { query: query.search })}</>}
      </p>
      <DefaultProductGrid rows={products} />
      {totalPages > 1 && <StorePagination basePath={basePath} query={query} totalPages={totalPages} />}
    </>
  );
}
