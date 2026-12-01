import { useTranslations } from "next-intl";
import { isIndexableSouqQuery, type SouqQuery } from "@workspace/lib/souq";
import type { SouqFacets, SouqListing as SouqListingData } from "@workspace/lib/souq/server";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { SouqEmpty } from "./souq-empty";
import { SouqFilters } from "./souq-filters";
import { SouqFiltersSheet } from "./souq-filters-sheet.client";
import { SouqPagination } from "./souq-pagination";
import { SouqProductGrid } from "./souq-product-grid";
import { SouqSort } from "./souq-sort.client";

/**
 * The shared body of the category, deals, search and store pages: desktop
 * filter sidebar, phone filter sheet, sort, grid (or the empty state, also past
 * the last page) and numbered pages.
 */
export function SouqListing({
  query,
  listing,
  facets,
  basePath,
  locale,
  hideStoreFilter,
  hideOnSaleFilter,
}: {
  query: SouqQuery;
  listing: SouqListingData;
  facets: SouqFacets;
  basePath: string;
  locale: SouqLocale;
  hideStoreFilter?: boolean;
  hideOnSaleFilter?: boolean;
}) {
  const t = useTranslations("souq.listing");
  const filterProps = { query, facets, basePath, locale, hideStoreFilter, hideOnSaleFilter };
  // Everything but the search (words and department scope): "clear" keeps the shopper's search.
  const clearParams = new URLSearchParams();
  if (query.q) clearParams.set("q", query.q);
  if (query.dept) clearParams.set("dept", query.dept);
  const filtered = !isIndexableSouqQuery({ ...query, q: null, dept: null, page: 1 });

  return (
    <div className="flex gap-6">
      <SouqFilters {...filterProps} />
      <div className="min-w-0 flex-1 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SouqFiltersSheet {...filterProps} />
            <p className="text-sm text-muted-foreground">{t("count", { count: listing.total })}</p>
          </div>
          <SouqSort query={query} basePath={basePath} locale={locale} />
        </div>
        {listing.items.length > 0 ? (
          <SouqProductGrid cards={listing.items} locale={locale} />
        ) : (
          <SouqEmpty clearHref={filtered ? souqHref(locale, basePath, clearParams) : null} />
        )}
        <SouqPagination query={query} pageCount={listing.pageCount} basePath={basePath} locale={locale} />
      </div>
    </div>
  );
}
