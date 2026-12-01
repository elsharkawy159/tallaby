import { useTranslations } from "next-intl";
import type { SouqFacets } from "@workspace/lib/souq/server";
import type { SouqQuery } from "@workspace/lib/souq";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

export type SouqFilterProps = {
  query: SouqQuery;
  facets: SouqFacets;
  basePath: string;
  locale: SouqLocale;
  hideStoreFilter?: boolean;
  /** The deals page lists sale items only, so its "on sale" box would do nothing. */
  hideOnSaleFilter?: boolean;
};

/**
 * The filter fields as a plain GET form (works before hydration). It carries
 * `q`, `dept` and `sort` as hidden fields and never `page`, so every change resets paging.
 * Shared by the desktop sidebar and the phone sheet.
 */
export function SouqFilterForm({ query, facets, basePath, locale, hideStoreFilter, hideOnSaleFilter }: SouqFilterProps) {
  const t = useTranslations("souq.filters");
  const clear = new URLSearchParams();
  if (query.q) clear.set("q", query.q);
  if (query.dept) clear.set("dept", query.dept);
  if (query.sort !== "relevance") clear.set("sort", query.sort);
  const hasFilters =
    query.stores.length > 0 ||
    query.priceMin !== null ||
    query.priceMax !== null ||
    query.minRating !== null ||
    query.onSale ||
    query.inStock;
  const stores = hideStoreFilter ? [] : facets.stores;

  return (
    <form action={souqHref(locale, basePath)} method="get" className="space-y-5 text-sm">
      {query.q ? <input type="hidden" name="q" value={query.q} /> : null}
      {query.dept ? <input type="hidden" name="dept" value={query.dept} /> : null}
      {query.sort !== "relevance" ? <input type="hidden" name="sort" value={query.sort} /> : null}

      <fieldset className="space-y-2">
        <legend className="mb-1 font-semibold">{t("price")}</legend>
        <div className="flex items-center gap-2">
          <input
            type="number"
            name="min"
            min={0}
            inputMode="numeric"
            defaultValue={query.priceMin ?? ""}
            placeholder={facets.priceRange ? String(Math.floor(facets.priceRange.min)) : t("min")}
            aria-label={t("min")}
            className="h-9 w-full min-w-0 rounded-md border bg-background px-2"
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
            className="h-9 w-full min-w-0 rounded-md border bg-background px-2"
          />
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 font-semibold">{t("rating")}</legend>
        {([4, 3] as const).map((r) => {
          const count = r === 4 ? facets.rating4Count : facets.rating3Count;
          return (
            <label key={r} className="flex items-center gap-2">
              <input
                type="radio"
                name="rating"
                value={r}
                defaultChecked={query.minRating === r}
                disabled={count === 0 && query.minRating !== r}
              />
              <span>{t(r === 4 ? "rating4" : "rating3")}</span>
              <span className="text-muted-foreground">({count})</span>
            </label>
          );
        })}
      </fieldset>

      <fieldset className="space-y-2">
        {hideOnSaleFilter ? null : (
          <label className="flex items-center gap-2">
            <input type="checkbox" name="sale" value="1" defaultChecked={query.onSale} />
            <span>{t("onSale")}</span>
            <span className="text-muted-foreground">({facets.onSaleCount})</span>
          </label>
        )}
        <label className="flex items-center gap-2">
          <input type="checkbox" name="stock" value="1" defaultChecked={query.inStock} />
          <span>{t("inStock")}</span>
          <span className="text-muted-foreground">({facets.inStockCount})</span>
        </label>
      </fieldset>

      {stores.length > 0 ? (
        <fieldset className="space-y-2">
          <legend className="mb-1 font-semibold">{t("store")}</legend>
          <div className="max-h-56 space-y-2 overflow-y-auto">
            {stores.map((s) => (
              <label key={s.subdomain} className="flex items-center gap-2">
                <input type="checkbox" name="store" value={s.subdomain} defaultChecked={query.stores.includes(s.subdomain)} />
                <span className="line-clamp-1 break-words">{s.name}</span>
                <span className="text-muted-foreground">({s.count})</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          className="h-9 flex-1 rounded-lg bg-primary px-4 font-medium text-primary-foreground transition hover:opacity-90"
        >
          {t("apply")}
        </button>
        {hasFilters ? (
          <a href={souqHref(locale, basePath, clear)} className="text-primary hover:underline">
            {t("clear")}
          </a>
        ) : null}
      </div>
    </form>
  );
}
