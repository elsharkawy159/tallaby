import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatPricePlain, type CurrencyLabel } from "@workspace/lib";
import { cn } from "@workspace/ui/lib/utils";
import { storeQueryHref, type StoreQuery } from "@/components/store-page/store-products";
import { appliedFilters, pickedFilters, type AppliedFilter } from "@/lib/store-site/shop-filter-view.lib";
import type { ShopFilters } from "@/lib/store-site/shop-filters.lib";
import { FilterLink } from "./shop-filters.client";

const RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--sf-brand)";

/** The address of the same list with other filters, from page 1. Brands go in `filters`: one alone writes `?brand=` too. */
export function filteredHref(basePath: string, query: StoreQuery, filters: ShopFilters | undefined): string {
  return storeQueryHref(basePath, { ...query, brand: undefined, filters, page: 1 });
}

/** Every filter in force as a chip that removes it, and "Clear all". Nothing when none is. */
export function ShopAppliedFilters({
  query,
  basePath,
  locale,
  currencyLabel,
  labels = {},
  brandNames,
}: {
  /** Its filters are the applied ones (`ShopListing.applied`), never the raw address. */
  query: StoreQuery;
  basePath: string;
  locale: string;
  currencyLabel?: CurrencyLabel;
  /** `ShopListing.labels`: colour and size names. */
  labels?: Record<string, string>;
  brandNames: ReadonlyMap<string, string>;
}) {
  const t = useTranslations("storefront.shopFilters");
  const picks = pickedFilters(query);
  const chips = appliedFilters(picks);
  if (!chips.length) return null;

  const price = (value: number) => formatPricePlain(value, locale, currencyLabel);
  const label = (chip: AppliedFilter): string => {
    switch (chip.kind) {
      case "price":
        if (picks.min !== null && picks.max !== null) return t("chipPriceBetween", { min: price(picks.min), max: price(picks.max) });
        return picks.min !== null ? t("chipPriceFrom", { min: price(picks.min) }) : t("chipPriceUpTo", { max: price(picks.max!) });
      case "size":
        return t("chipSize", { size: labels[chip.key] ?? chip.value });
      case "color":
        return labels[chip.key] ?? chip.value;
      case "brand":
        return brandNames.get(chip.value) ?? t("brand");
      case "rating":
        return t(chip.value === "4" ? "rating4" : "rating3");
      default:
        return t(chip.kind);
    }
  };

  return (
    <nav aria-label={t("applied")} className="mb-5">
      <ul className="flex flex-wrap items-center gap-2">
        {chips.map((chip) => (
          <li key={chip.key} className="max-w-full">
            <FilterLink
              href={filteredHref(basePath, query, chip.without)}
              prefetch={false}
              aria-label={t("remove", { label: label(chip) })}
              className={cn(
                "inline-flex min-h-11 max-w-full items-center gap-2 rounded-[min(var(--sf-radius,22px),22px)] bg-(--sf-shelf) ps-4 pe-3 text-sm font-medium text-(--sf-ink) transition-colors hover:bg-[color-mix(in_srgb,var(--sf-ink)_12%,var(--sf-shelf))] motion-reduce:transition-none lg:min-h-9",
                RING,
              )}
            >
              {/* A seller's name may be in the other script; the page's own words keep the page's direction ("50 EGP فأكثر"). */}
              {chip.kind === "color" || chip.kind === "brand" ? <bdi className="truncate">{label(chip)}</bdi> : <span className="truncate">{label(chip)}</span>}
              <X className="size-3.5 shrink-0" aria-hidden />
            </FilterLink>
          </li>
        ))}
        <li>
          <FilterLink href={filteredHref(basePath, query, undefined)} prefetch={false} className={cn("inline-flex min-h-11 items-center px-2 text-sm font-medium underline underline-offset-4 lg:min-h-9", RING)}>
            {t("clearAll")}
          </FilterLink>
        </li>
      </ul>
    </nav>
  );
}
