import { ArrowDownUpIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { SouqQuery } from "@workspace/lib/souq";
import type { SouqFacets, SouqListing as SouqListingData } from "@workspace/lib/souq/server";
import { souqAppliedFilterCount, souqAppliedFilters, souqClearFiltersHref } from "@/lib/souq/souq-filters.lib";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import { SouqAppliedFilters } from "./souq-applied-filters";
import { SouqDialogButton } from "./souq-dialog.client";
import { SouqEmpty } from "./souq-empty";
import { SouqFilterForm } from "./souq-filter-form";
import { SouqFilters } from "./souq-filters";
import { SouqPagination } from "./souq-pagination";
import { SouqProductGrid } from "./souq-product-grid";
import { SOUQ_SORT_ID, SouqSortMenu, SouqSortSheet } from "./souq-sort.client";

/** The phone filter sheet (a native modal dialog, opened from the sticky bar). */
const FILTERS_ID = "souq-filters";

const barButton =
  "inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg border border-(--souq-line) bg-(--souq-panel) px-3 text-sm font-semibold text-(--souq-ink)";

/**
 * The shared body of the category, deals, search and store pages (design
 * proposal §5): desktop filter sidebar; on phones a sticky Filter / Sort bar
 * whose two bottom sheets hold the same GET form and the sort links; the result
 * header («573 منتجًا في الإلكترونيات») with the sort menu; the applied-filter
 * chips; the grid (or the empty state, also past the last page) and numbered
 * pages. Every change is a plain URL navigation; the parsed query is the state.
 */
export function SouqListing({
  query,
  listing,
  facets,
  basePath,
  locale,
  scopeName,
  hideStoreFilter,
  hideOnSaleFilter,
}: {
  query: SouqQuery;
  listing: SouqListingData;
  facets: SouqFacets;
  basePath: string;
  locale: SouqLocale;
  /** The category the results are in, for «573 منتجًا في <name>». */
  scopeName?: string;
  hideStoreFilter?: boolean;
  hideOnSaleFilter?: boolean;
}) {
  const t = useTranslations("souq");
  const filterProps = { query, facets, basePath, locale, hideStoreFilter, hideOnSaleFilter };
  const applied = souqAppliedFilters(query, {
    basePath,
    locale,
    storeNames: new Map(facets.stores.map((s) => [s.subdomain, s.name])),
  });
  const clearHref = souqClearFiltersHref(query, basePath, locale);
  const appliedCount = souqAppliedFilterCount(query);

  return (
    <div className="flex gap-4 lg:gap-6">
      <SouqFilters {...filterProps} />
      <div className="min-w-0 flex-1 space-y-3">
        <div className="sticky top-[112px] z-20 -mx-3 flex gap-2 bg-(--souq-page) px-3 py-2 md:top-[104px] lg:hidden">
          <SouqDialogButton target={FILTERS_ID} className={barButton}>
            <SlidersHorizontalIcon className="size-4 shrink-0" aria-hidden />
            <span className="truncate">
              {appliedCount > 0 ? t("filters.openCount", { count: appliedCount }) : t("filters.open")}
            </span>
          </SouqDialogButton>
          <SouqDialogButton target={SOUQ_SORT_ID} className={barButton}>
            <ArrowDownUpIcon className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{t(`sort.${query.sort}`)}</span>
          </SouqDialogButton>
        </div>

        <div className="flex items-center justify-between gap-3">
          {/* The results heading: cards are <h3>, so the grid needs an <h2> above it (audit M5 heading-order). */}
          <h2 className="text-sm font-normal text-(--souq-muted)">
            {scopeName
              ? t.rich("listing.countIn", {
                  count: listing.total,
                  name: scopeName,
                  scope: (chunks) => <bdi className="font-semibold text-(--souq-ink)">{chunks}</bdi>,
                })
              : t("listing.count", { count: listing.total })}
          </h2>
          <SouqSortMenu query={query} basePath={basePath} locale={locale} />
        </div>

        <SouqAppliedFilters filters={applied} clearHref={clearHref} locale={locale} />

        {listing.items.length > 0 ? (
          <SouqProductGrid cards={listing.items} locale={locale} />
        ) : (
          <SouqEmpty clearHref={applied.length > 0 ? clearHref : null} />
        )}
        <SouqPagination query={query} pageCount={listing.pageCount} basePath={basePath} locale={locale} />
      </div>

      <dialog
        id={FILTERS_ID}
        aria-labelledby={`${FILTERS_ID}-title`}
        className="souq-sheet m-0 mt-auto w-full max-w-none overflow-hidden rounded-t-2xl bg-(--souq-panel) p-0 text-(--souq-ink) lg:hidden"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex items-center justify-between border-b border-(--souq-line) px-5 py-3">
            <h2 id={`${FILTERS_ID}-title`} className="text-base font-bold">
              {t("filters.title")}
            </h2>
            <form method="dialog">
              <button
                type="submit"
                aria-label={t("filters.close")}
                className="-me-2 inline-flex size-10 items-center justify-center rounded-full text-(--souq-muted) hover:bg-(--souq-chip)"
              >
                <XIcon className="size-5" aria-hidden />
              </button>
            </form>
          </div>
          <div className="overflow-y-auto px-5 pt-4">
            <SouqFilterForm {...filterProps} variant="sheet" total={listing.total} />
          </div>
        </div>
      </dialog>
      <SouqSortSheet query={query} basePath={basePath} locale={locale} />
    </div>
  );
}
