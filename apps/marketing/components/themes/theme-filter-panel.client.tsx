"use client";

import { useTranslations } from "next-intl";
import { facetCounts, facetOptions, filterThemes, nicheOptions, pickNiche, toggleOption, type ThemeFacet, type ThemeFilters } from "@/lib/themes/theme-filters.lib";
import type { ThemeListItem } from "@/lib/themes/themes.types";
import { CheckList, ColorList, FilterGroup, type FilterOption } from "./filter-options.client";
import { NicheFilter } from "./niche-filter.client";

/** An option's name in the page's language, for the panel and the chips. */
export function useFacetLabels(): Record<ThemeFacet, (value: string) => string> {
  const industries = useTranslations("themes.industries");
  const styles = useTranslations("themes.styles");
  const colors = useTranslations("themes.colors");
  const features = useTranslations("themes.features");
  return { industries, styles, colors, features };
}

/** Every filter group. It sits in the sidebar and in the phone sheet; `idPrefix` keeps the two copies' ids apart. */
export function ThemeFilterPanel({
  idPrefix,
  dir,
  locale,
  themes,
  filters,
  onChange,
}: {
  idPrefix: string;
  dir: "ltr" | "rtl";
  locale: string;
  themes: readonly ThemeListItem[];
  filters: ThemeFilters;
  onChange: (filters: ThemeFilters) => void;
}) {
  const t = useTranslations("themes.filters");
  const labels = useFacetLabels();
  const available = facetOptions(themes);
  const counts = facetCounts(themes, filters);
  const niches = nicheOptions(themes, filters);

  const group = (facet: ThemeFacet, List: typeof CheckList) => {
    if (!available[facet].length) return null;
    const picked: readonly string[] = filters[facet];
    const options = available[facet].map((value): FilterOption => {
      const count = counts[facet][value] ?? 0;
      const checked = picked.includes(value);
      return { value, label: labels[facet](value), count, checked, disabled: !count && !checked };
    });
    return (
      <FilterGroup title={t(facet)} picked={picked.length}>
        <List idPrefix={`${idPrefix}-${facet}`} options={options} onToggle={(value) => onChange(toggleOption(filters, facet, value))} />
      </FilterGroup>
    );
  };

  return (
    <div>
      {group("industries", CheckList)}
      {niches.length > 1 || filters.niche ? (
        <FilterGroup title={t("niches")} picked={filters.niche ? 1 : 0} defaultOpen={false}>
          <NicheFilter
            idPrefix={`${idPrefix}-niche`}
            dir={dir}
            options={niches}
            selected={filters.niche}
            anyCount={filterThemes(themes, pickNiche(filters, null), locale).length}
            onPick={(option) => onChange(pickNiche(filters, option))}
          />
        </FilterGroup>
      ) : null}
      {group("styles", CheckList)}
      {group("colors", ColorList)}
      {group("features", CheckList)}
    </div>
  );
}
