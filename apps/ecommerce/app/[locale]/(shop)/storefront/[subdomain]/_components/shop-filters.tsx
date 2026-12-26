import { useTranslations } from "next-intl";
import { DEFAULT_CURRENCY, currencyLabelText, type CurrencyLabel } from "@workspace/lib";
import { taxonomyName } from "@workspace/lib/i18n/taxonomy-name";
import type { ShopFiltersLayout } from "@workspace/lib/stores/shop-filters";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import { storeQueryHref, type StoreQuery } from "@/components/store-page/store-products";
import { categoryRows, type CategoryRow } from "@/lib/store-site/category-landing.lib";
import { shopFilterView } from "@/lib/store-site/shop-filter-view.lib";
import { categoryMoveFilters, type ShopFacets } from "@/lib/store-site/shop-filters.lib";
import { storeBrandName, type StoreBrandRef } from "@/lib/store-site/store-brands.lib";
import { crawlRel } from "@/lib/store-seo/crawl-rel.lib";
import type { StorefrontCategory } from "@/lib/storefront.server";
import { filteredHref } from "./shop-applied-filters";
import { SHOP_FILTERS_ID } from "./shop-catalog.lib";
import { Section, ShopFilterForm, ShopFiltersSheet, ShowMore, type ShopFilterFormProps } from "./shop-filters.client";

/** Categories shown in the column before "Show more". */
const SHORT_CATEGORIES = 8;

export type ShopFiltersProps = {
  /** Its filters are the applied ones (`ShopListing.applied`), never the raw address. */
  query: StoreQuery;
  facets: ShopFacets | null;
  categories: StorefrontCategory[];
  brands: StoreBrandRef[];
  basePath: string;
  locale: string;
  layout: ShopFiltersLayout;
  /** Products listed; null when not known. */
  total: number | null;
  /** The store's default language, read by a store language other than Arabic and English (F-144a). */
  storeDefault?: string;
  currencyLabel?: CurrencyLabel;
};

/** What the form draws, or null when the page has no filter to offer. */
export function shopFilterForm({ query, facets, brands, basePath, locale, layout, total, storeDefault, currencyLabel = DEFAULT_CURRENCY }: ShopFiltersProps): ShopFilterFormProps | null {
  if (layout === "off") return null;
  const view = shopFilterView(query, facets, new Map(brands.map((brand) => [brand.id, storeBrandName(brand, locale, storeDefault)])));
  return view && { view, basePath, locale, total, currency: currencyLabelText(currencyLabel, locale), clearHref: filteredHref(basePath, query, undefined) };
}

/**
 * The filters in the page: the column (`side`) or the row of drop-downs
 * (`top`). Under 1024px it stays hidden (`ShopFiltersButton` opens the sheet)
 * unless it is the address's target, which is how that button works without scripts.
 */
export function ShopFiltersPanel(props: ShopFiltersProps) {
  const t = useTranslations("storefront.shopFilters");
  const form = shopFilterForm(props);
  if (props.layout === "off") return null;
  if (props.layout === "top") {
    if (!form) return null;
    return (
      <div id={SHOP_FILTERS_ID} className="hidden w-full scroll-mt-24 target:block lg:block lg:w-auto lg:min-w-0 lg:flex-1">
        <ShopFilterForm {...form} variant="top" />
      </div>
    );
  }
  const rows = categoryRows(props.query.category, props.categories);
  if (!form && !rows.length) return null;
  return (
    <div id={SHOP_FILTERS_ID} className={cn("hidden scroll-mt-24 pb-8 target:block lg:block lg:pb-2", rows.length ? "[&>details]:border-t-0" : "[&_details:first-of-type]:border-t-0")}>
      {rows.length > 0 && (
        <Section title={t("category")}>
          <CategoryList {...props} rows={rows} />
        </Section>
      )}
      {form && <ShopFilterForm {...form} variant="side" />}
    </div>
  );
}

/** Phones and tablets: "Filters (2)", which opens the sheet. */
export function ShopFiltersButton({ fontClassName, ...props }: ShopFiltersProps & { fontClassName: string }) {
  const form = shopFilterForm(props);
  return form && <ShopFiltersSheet {...form} fontClassName={fontClassName} />;
}

/** The column's categories: links, with the same address as the circles and chips it replaces. */
function CategoryList({ query, categories, basePath, locale, storeDefault, rows }: ShopFiltersProps & { rows: CategoryRow<StorefrontCategory>[] }) {
  const t = useTranslations("storefront");
  const moved = { brand: query.brand, sort: query.sort, filters: categoryMoveFilters(query.filters) };
  // Main categories already count their sub-categories' products.
  const total = categories.filter((c) => !c.parentKey).reduce((sum, c) => sum + c.productCount, 0);

  const item = (key: string, href: string, label: string, count: number, current: boolean, depth: number) => (
    <li key={key} style={depth ? { paddingInlineStart: `${depth * 14}px` } : undefined}>
      <Link
        href={href}
        rel={crawlRel(href)}
        scroll={false}
        aria-current={current ? "true" : undefined}
        className={cn(
          "flex min-h-11 items-center gap-3 rounded-[min(var(--sf-radius,6px),6px)] text-sm leading-snug transition-colors hover:text-(--sf-brand) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--sf-brand) motion-reduce:transition-none lg:min-h-9",
          current && "font-semibold text-(--sf-brand)",
        )}
      >
        <bdi className="min-w-0 break-words">{label}</bdi>
        <span className="ms-auto shrink-0 ps-2 text-xs font-normal tabular-nums text-(--sf-muted)">{count}</span>
      </Link>
    </li>
  );
  const row = ({ category, depth, all, current }: CategoryRow<StorefrontCategory>) => {
    // One that holds others opens on them: a kept sort or filter would list its products instead.
    const lists = all || !category.childKeys.length;
    const name = taxonomyName(category, locale, storeDefault) ?? "";
    return item(category.key, storeQueryHref(basePath, { ...(lists && moved), category: category.key, all }), all ? t("allInCategory", { category: name }) : name, category.productCount, current, depth);
  };
  const short = rows.length > SHORT_CATEGORIES + 1 ? rows.slice(0, SHORT_CATEGORIES) : rows;
  const rest = rows.slice(short.length);

  return (
    <nav aria-label={t("categoriesLabel")}>
      <ul>
        {item("", storeQueryHref(basePath, moved), t("allProducts"), total, !query.category, 0)}
        {short.map(row)}
      </ul>
      {rest.length > 0 && (
        <ShowMore count={rest.length} startOpen={rest.some((r) => r.current)}>
          <ul>{rest.map(row)}</ul>
        </ShowMore>
      )}
    </nav>
  );
}
