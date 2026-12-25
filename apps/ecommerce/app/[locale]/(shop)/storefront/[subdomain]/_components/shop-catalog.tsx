import { Suspense, type ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import type { CurrencyLabel } from "@workspace/lib";
import type { ShopFiltersLayout } from "@workspace/lib/stores/shop-filters";
import { cn } from "@workspace/ui/lib/utils";
import { STORE_PAGE_SIZE, StorePagination, storeQueryHref, type StoreQuery } from "@/components/store-page/store-products";
import { readCatalogPage, type CatalogPage } from "@/lib/store-site/catalog-page.server";
import { categoryRows } from "@/lib/store-site/category-landing.lib";
import { pickedFilters } from "@/lib/store-site/shop-filter-view.lib";
import { NO_SHOP_FILTERS, SHOP_FILTERS_MIN_PRODUCTS, SHOP_INDEX_MAX_PRODUCTS, shopFilterCount, type ShopListing } from "@/lib/store-site/shop-filters.lib";
import { loadShopListing } from "@/lib/store-site/shop-index.server";
import { storeBrandName, type StoreBrandRef } from "@/lib/store-site/store-brands.lib";
import { getStorefrontBrands, type StorefrontBrand } from "@/lib/store-site/store-data.server";
import { storeCategoryFilter, type StorefrontCategory } from "@/lib/storefront.server";
import { CategoryCircles } from "./category-circles";
import { filteredHref, ShopAppliedFilters } from "./shop-applied-filters";
import { ShopCardSize, ShopCards } from "./shop-card-size.client";
import { CARD_SIZE_SCRIPT, SHOP_COUNT_ID } from "./shop-catalog.lib";
import { ShopFiltersButton, ShopFiltersPanel, shopFilterForm, type ShopFiltersProps } from "./shop-filters";
import { ShopNavigationProvider, ShopResults } from "./shop-filters.client";
import { CatalogEmpty, CatalogHeader, SubCategoryChips } from "./storefront-catalog";

export type CatalogColumnCount = 3 | 4;

type ShopCatalogViewProps = {
  locale: string;
  categories: StorefrontCategory[];
  query: StoreQuery;
  basePath: string;
  /** The store's default language, read by a store language other than Arabic and English (F-144a). */
  storeDefault?: string;
  layout: ShopFiltersLayout;
  currencyLabel: CurrencyLabel;
  /** The store's font variables and site root class, for the phone sheet, which is drawn outside the site. */
  fontClassName: string;
  /** False for a theme whose card is a one-column row: it has one size. */
  resizableCards: boolean;
  /** Draws a page of products in the site's own card. */
  renderProducts: (rows: unknown[], columns: CatalogColumnCount) => ReactNode;
  /** The page's title, and its search and sort when it has them. */
  header: ReactNode;
  page: Promise<CatalogPage>;
  /** Null when the page needs no index: filters are off and none is picked. */
  listing: Promise<ShopListing> | null;
  brands: Promise<StoreBrandRef[]>;
};

type ShopCatalogProps = Omit<ShopCatalogViewProps, "header" | "page" | "listing" | "brands"> & {
  sellerId: string;
  /** The request host's store. */
  storeId: string;
  /** The page's one brand; `query.brand` is its id. */
  brand?: StorefrontBrand;
};

/**
 * The products of a builder site's /products page with its filters (F-154f).
 * One product read and one listing (the index) are started together and shared
 * by the panel, the chips, the count and the grid.
 */
export function ShopCatalog({ sellerId, storeId, brand, ...props }: ShopCatalogProps) {
  const { locale, categories, query, basePath, storeDefault, layout } = props;
  const active = categories.find((c) => c.key === query.category);
  const storeCategory = active ? storeCategoryFilter(active, categories) : undefined;

  const listing =
    layout !== "off" || query.filters
      ? loadShopListing({ sellerId, storeId, locale, category: storeCategory, brandId: query.brand, search: query.search, filters: query.filters ?? NO_SHOP_FILTERS })
      : null;
  const page = readCatalogPage({ sellerId, storeId, locale, storeDefault, storeCategory, query, pageSize: STORE_PAGE_SIZE, listing: listing ?? undefined });
  const brands: Promise<StoreBrandRef[]> = layout !== "off" || brand ? getStorefrontBrands(sellerId, storeId) : Promise.resolve([]);
  // The parts below await it and show the error; a failed read must not also crash the process before they do.
  page.catch(() => {});

  return (
    <ShopCatalogView
      {...props}
      header={<CatalogHeader locale={locale} categories={categories} query={query} basePath={basePath} brand={brand} storeDefault={storeDefault} />}
      page={page}
      listing={listing}
      brands={brands}
    />
  );
}

/** The page's layout: a store's, and the theme preview's with its demo store. Each part streams on its own. */
export async function ShopCatalogView(props: ShopCatalogViewProps) {
  const { locale, categories, query, basePath, storeDefault, layout, currencyLabel, fontClassName, resizableCards, renderProducts, header, page, listing, brands } = props;
  const panel: PanelInput = { query, categories, basePath, locale, layout, storeDefault, currencyLabel, listing, brands };
  const rows = layout === "side" ? categoryRows(query.category, categories) : [];
  const column = layout === "side" && (await hasColumn(panel, rows.length > 0));
  const columns: CatalogColumnCount = column ? 3 : 4;
  // The column lists the categories, so the circles and chips are for smaller screens only.
  const upToColumn = column && rows.length > 0 ? "lg:hidden" : undefined;
  // Another list shows its skeleton; another filter keeps this one, dimmed, until the new products are ready.
  const listKey = JSON.stringify([query.category, query.all, query.search, query.sort, query.page]);

  const list = (
    <Suspense key={listKey} fallback={<GridSkeleton columns={columns} />}>
      <Grid page={page} basePath={basePath} asked={query}>
        {(products) => renderProducts(products, columns)}
      </Grid>
    </Suspense>
  );

  return (
    <ShopNavigationProvider>
      {categories.filter((c) => !c.parentKey).length > 1 && (
        <div className={upToColumn}>
          <CategoryCircles categories={categories} query={query} basePath={basePath} storeDefault={storeDefault} />
        </div>
      )}
      <section id="products" className="scroll-mt-20">
        {header}
        <SubCategoryChips locale={locale} categories={categories} query={query} basePath={basePath} brandId={query.brand} storeDefault={storeDefault} className={cn("[&_a]:h-11 md:[&_a]:h-9", upToColumn)} />

        <div className={cn(column && "lg:grid lg:grid-cols-[264px_minmax(0,1fr)] lg:items-start lg:gap-10")}>
          {column && (
            // It scrolls by itself when taller than the screen; the padding keeps focus rings inside it.
            <div className="lg:sticky lg:top-24 lg:-m-1.5 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:overscroll-contain lg:p-1.5 lg:pe-4 lg:[scrollbar-color:var(--sf-line)_transparent] lg:[scrollbar-width:thin]">
              <Suspense fallback={<ColumnSkeleton />}>
                <Panel {...panel} />
              </Suspense>
            </div>
          )}
          <div className="min-w-0">
            <div className={cn("mb-5 flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2", layout === "top" && "lg:flex-nowrap")}>
              {listing && (
                <Suspense key={listKey} fallback={<span aria-hidden className="h-11 w-28 rounded-[min(var(--sf-radius,22px),22px)] bg-(--sf-shelf) lg:hidden" />}>
                  <SheetButton {...panel} page={page} fontClassName={fontClassName} />
                </Suspense>
              )}
              {listing && layout === "top" && (
                <Suspense fallback={<BarSkeleton />}>
                  <Panel {...panel} />
                </Suspense>
              )}
              <p id={SHOP_COUNT_ID} tabIndex={-1} aria-live="polite" className={cn("me-auto min-w-0 text-sm text-(--sf-muted) outline-none", layout === "top" && "lg:ms-auto lg:me-0")}>
                <Suspense key={listKey} fallback={<span aria-hidden className="inline-block h-4 w-20 rounded bg-(--sf-shelf) align-middle" />}>
                  <ResultCount page={page} />
                </Suspense>
              </p>
              {resizableCards && <ShopCardSize />}
            </div>
            {(query.filters || query.brand) && (
              <Suspense fallback={<div aria-hidden className="mb-5 h-11 lg:h-9" />}>
                <Applied {...panel} />
              </Suspense>
            )}
            <ShopResults>
              {resizableCards ? (
                // Around the skeleton too, so a saved card size is there from the first paint.
                <ShopCards column={column}>
                  <span hidden dangerouslySetInnerHTML={{ __html: CARD_SIZE_SCRIPT }} />
                  {list}
                </ShopCards>
              ) : (
                list
              )}
            </ShopResults>
          </div>
        </div>
      </section>
    </ShopNavigationProvider>
  );
}

type PanelInput = Pick<ShopCatalogViewProps, "categories" | "basePath" | "locale" | "layout" | "storeDefault" | "currencyLabel" | "query" | "listing" | "brands">;

/** The panel's props once the index is read: picks are the applied ones, never the raw address. */
async function panelProps({ listing, brands, query, ...rest }: PanelInput): Promise<ShopFiltersProps> {
  const [loaded, brandList] = await Promise.all([listing, brands]);
  const applied = loaded && shopFilterCount(loaded.applied) ? loaded.applied : undefined;
  return { ...rest, query: { ...query, filters: applied }, facets: loaded?.facets ?? null, brands: brandList, total: null };
}

/**
 * Whether the page has the filter column. It has to be known before the grid is
 * drawn (three cards or four). A store with categories and enough products
 * always has one, so its page never waits; any other waits for the index,
 * whose read runs beside the product read.
 */
async function hasColumn(panel: PanelInput, hasCategories: boolean): Promise<boolean> {
  const products = panel.categories.reduce((sum, c) => (c.parentKey ? sum : sum + c.productCount), 0);
  if (hasCategories && products >= SHOP_FILTERS_MIN_PRODUCTS && products <= SHOP_INDEX_MAX_PRODUCTS) return true;
  const props = await panelProps(panel);
  return props.facets !== null && (hasCategories || shopFilterForm(props) !== null);
}

async function Panel(panel: PanelInput) {
  return <ShopFiltersPanel {...await panelProps(panel)} />;
}

async function SheetButton({ page, fontClassName, ...panel }: PanelInput & { page: Promise<CatalogPage>; fontClassName: string }) {
  const [props, { total }] = await Promise.all([panelProps(panel), page]);
  return <ShopFiltersButton {...props} total={total} fontClassName={fontClassName} />;
}

async function Applied(panel: PanelInput) {
  const [{ query, brands, basePath, locale, currencyLabel, storeDefault }, listing] = await Promise.all([panelProps(panel), panel.listing]);
  return (
    <ShopAppliedFilters
      query={query}
      basePath={basePath}
      locale={locale}
      currencyLabel={currencyLabel}
      labels={listing?.labels}
      brandNames={new Map(brands.map((b) => [b.id, storeBrandName(b, locale, storeDefault)]))}
    />
  );
}

async function ResultCount({ page }: { page: Promise<CatalogPage> }) {
  const [t, { total, query }] = await Promise.all([getTranslations("pages.stores"), page]);
  return (
    <>
      {t("resultsCount", { count: total })}
      {query.search && <> {t("resultsFor", { query: query.search })}</>}
    </>
  );
}

async function Grid({ page, basePath, asked, children }: { page: Promise<CatalogPage>; basePath: string; asked: StoreQuery; children: (products: unknown[]) => ReactNode }) {
  const { products, total, query } = await page;
  if (!products.length) {
    // Clearing the filters keeps the category and the search; with none on, it clears those.
    const clearHref = shopFilterCount(pickedFilters(query))
      ? filteredHref(basePath, query, undefined)
      : asked.category || asked.search || asked.page > 1
        ? storeQueryHref(basePath, { sort: query.sort })
        : undefined;
    return <CatalogEmpty clearHref={clearHref} />;
  }
  const totalPages = Math.ceil(total / STORE_PAGE_SIZE);
  return (
    <>
      {children(products)}
      {totalPages > 1 && <StorePagination basePath={basePath} query={query} totalPages={totalPages} />}
    </>
  );
}

const BONE = "rounded-[min(var(--sf-radius,8px),8px)] bg-(--sf-shelf)";

function ColumnSkeleton() {
  return (
    <div aria-hidden className="hidden space-y-4 pt-3 lg:block">
      {["w-2/5", "w-4/5", "w-3/5", "w-3/4", "w-1/2", "w-2/5", "w-full"].map((width, i) => (
        <div key={i} className={cn("h-5", width, BONE)} />
      ))}
    </div>
  );
}

function BarSkeleton() {
  return (
    <div aria-hidden className="hidden flex-1 gap-2 lg:flex">
      {[24, 24, 28, 24].map((width, i) => (
        <div key={i} style={{ width: `${width / 4}rem` }} className="h-11 rounded-[min(var(--sf-radius,22px),22px)] bg-(--sf-shelf)" />
      ))}
    </div>
  );
}

function GridSkeleton({ columns }: { columns: CatalogColumnCount }) {
  return (
    <div aria-hidden data-product-grid="" className={cn("grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 md:gap-x-5", columns === 4 && "lg:grid-cols-4")}>
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="space-y-3">
          <div className={cn("aspect-[4/5] w-full", BONE)} />
          <div className={cn("h-4 w-3/4", BONE)} />
          <div className={cn("h-4 w-1/3", BONE)} />
        </div>
      ))}
    </div>
  );
}
