import { useTranslations } from "next-intl";
import type { SouqFacets } from "@workspace/lib/souq/server";
import type { SouqQuery } from "@workspace/lib/souq";
import { souqClearFiltersHref, souqListingHref, souqQuickPriceRanges } from "@/lib/souq/souq-filters.lib";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { useSouqPriceLabel } from "./souq-applied-filters";
import { SouqApplyButton } from "./souq-apply-button.client";
import { SouqStoreFilter } from "./souq-store-filter.client";

export type SouqFilterProps = {
  query: SouqQuery;
  facets: SouqFacets;
  basePath: string;
  locale: SouqLocale;
  hideStoreFilter?: boolean;
  /** The deals page lists sale items only, so its "on sale" box would do nothing. */
  hideOnSaleFilter?: boolean;
};

const legend = "mb-2 text-[13px] font-bold text-(--souq-ink)";
const field = "h-9 w-full min-w-0 rounded-lg border border-(--souq-line) bg-(--souq-panel) px-2";

/**
 * The filter fields as a plain GET form (works before hydration). It carries
 * `q`, `dept` and `sort` as hidden fields and never `page`, so every change resets paging.
 * Quick price ranges are plain links (full loads, like the form, so the phone sheet never stays open). Shared by the desktop sidebar and the
 * phone sheet (`variant="sheet"`: a sticky «عرض 143 منتجًا» button, `total` = the page's count).
 */
export function SouqFilterForm({
  query,
  facets,
  basePath,
  locale,
  hideStoreFilter,
  hideOnSaleFilter,
  variant = "sidebar",
  total = 0,
}: SouqFilterProps & { variant?: "sidebar" | "sheet"; total?: number }) {
  const t = useTranslations("souq.filters");
  const priceLabel = useSouqPriceLabel(locale);
  const hasFilters =
    query.stores.length > 0 ||
    query.priceMin !== null ||
    query.priceMax !== null ||
    query.minRating !== null ||
    query.onSale ||
    query.inStock;
  const stores = hideStoreFilter ? [] : facets.stores;
  const ranges = souqQuickPriceRanges(facets.priceRange);
  const clearLink = hasFilters ? (
    <a href={souqClearFiltersHref(query, basePath, locale)} className="text-sm font-semibold text-(--souq-brand) hover:underline">
      {t("clear")}
    </a>
  ) : null;

  return (
    <form action={souqHref(locale, basePath)} method="get" className="space-y-5 text-sm text-(--souq-ink)">
      {query.q ? <input type="hidden" name="q" value={query.q} /> : null}
      {query.dept ? <input type="hidden" name="dept" value={query.dept} /> : null}
      {query.sort !== "relevance" ? <input type="hidden" name="sort" value={query.sort} /> : null}

      <fieldset>
        <legend className={legend}>{t("price")}</legend>
        {ranges.length > 0 ? (
          <ul aria-label={t("quick")} className="mb-2.5 flex flex-wrap gap-1.5">
            {ranges.map((r) => {
              const active = query.priceMin === r.min && query.priceMax === r.max;
              return (
                <li key={`${r.min}-${r.max}`}>
                  <a
                    href={souqListingHref(query, active ? { priceMin: null, priceMax: null } : { priceMin: r.min, priceMax: r.max }, basePath, locale)}
                    aria-current={active ? "true" : undefined}
                    className={`inline-flex h-8 items-center rounded-full border px-3 text-[12.5px] whitespace-nowrap transition ${
                      active
                        ? "border-(--souq-brand) bg-(--souq-brand-soft) font-semibold text-(--souq-brand)"
                        : "border-(--souq-line) hover:border-(--souq-brand) hover:text-(--souq-brand)"
                    }`}
                  >
                    {priceLabel(r.min, r.max)}
                  </a>
                </li>
              );
            })}
          </ul>
        ) : null}
        <div className="flex items-center gap-2">
          <input
            type="number"
            name="min"
            min={0}
            inputMode="numeric"
            defaultValue={query.priceMin ?? ""}
            placeholder={facets.priceRange ? String(Math.floor(facets.priceRange.min)) : t("min")}
            aria-label={t("min")}
            className={field}
          />
          <span aria-hidden>-</span>
          <input
            type="number"
            name="max"
            min={0}
            inputMode="numeric"
            defaultValue={query.priceMax ?? ""}
            placeholder={facets.priceRange ? String(Math.ceil(facets.priceRange.max)) : t("max")}
            aria-label={t("max")}
            className={field}
          />
        </div>
      </fieldset>

      <fieldset className="space-y-1">
        <legend className={legend}>{t("rating")}</legend>
        {([4, 3] as const).map((r) => {
          const count = r === 4 ? facets.rating4Count : facets.rating3Count;
          return (
            <label key={r} className="flex min-h-8 items-center gap-2">
              <input
                type="radio"
                name="rating"
                value={r}
                defaultChecked={query.minRating === r}
                disabled={count === 0 && query.minRating !== r}
                className="size-4 accent-(--souq-brand)"
              />
              <span className="flex-1">{t(r === 4 ? "rating4" : "rating3")}</span>
              <span className="text-xs text-(--souq-muted) tabular-nums">{count}</span>
            </label>
          );
        })}
      </fieldset>

      <fieldset className="space-y-1">
        {hideOnSaleFilter ? null : (
          <label className="flex min-h-8 items-center gap-2">
            <input type="checkbox" name="sale" value="1" defaultChecked={query.onSale} className="size-4 accent-(--souq-brand)" />
            <span className="flex-1">{t("onSale")}</span>
            <span className="text-xs text-(--souq-muted) tabular-nums">{facets.onSaleCount}</span>
          </label>
        )}
        <label className="flex min-h-8 items-center gap-2">
          <input type="checkbox" name="stock" value="1" defaultChecked={query.inStock} className="size-4 accent-(--souq-brand)" />
          <span className="flex-1">{t("inStock")}</span>
          <span className="text-xs text-(--souq-muted) tabular-nums">{facets.inStockCount}</span>
        </label>
      </fieldset>

      {stores.length > 0 ? (
        <fieldset>
          <legend className={legend}>{t("store")}</legend>
          <SouqStoreFilter
            stores={stores.map((s) => ({ ...s, checked: query.stores.includes(s.subdomain) }))}
          />
        </fieldset>
      ) : null}

      {variant === "sheet" ? (
        <div className="sticky bottom-0 -mx-5 flex items-center gap-4 border-t border-(--souq-line) bg-(--souq-panel) px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {clearLink}
          <SouqApplyButton
            label={t("showResults", { count: total })}
            changedLabel={t("showChanged")}
            className="h-11 flex-1 rounded-lg bg-(--souq-brand) px-4 font-semibold text-white transition hover:opacity-90"
          />
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="h-9 flex-1 rounded-lg bg-(--souq-brand) px-4 font-semibold text-white transition hover:opacity-90"
          >
            {t("apply")}
          </button>
          {clearLink}
        </div>
      )}
    </form>
  );
}
