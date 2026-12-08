import type { TemplateStyle, ThemeColor, ThemeFeature } from "@workspace/store-sections/templates";
import { normalizeDocsSearch } from "@workspace/lib/docs/docs-search";
import { INDUSTRY_CODES, type IndustryCode } from "@/lib/marketing/templates.data";
import type { ThemeListItem } from "./themes.types";

/**
 * The filters of themes.tallaby.com/themes (ROADMAP.md F-122). The state lives
 * in the URL, so a filtered list can be shared and comes back with Back:
 *
 *   ?q=&industry=fa,be&niche=&style=luxe&color=teal&feature=video&sort=newest
 *
 * Any of the options picked in one group, all of the groups together. A trade
 * (niche) is one at a time and pins its industry. Values we don't know are
 * ignored, so an old link never breaks.
 *
 * This file runs in the browser: the three lists below repeat the ones in
 * @workspace/store-sections/templates, which brings the whole catalog with it
 * (theme-filters.lib.test.ts keeps them equal).
 */
export const THEME_STYLES: readonly TemplateStyle[] = ["luxe", "bold", "warm", "minimal", "playful", "classic"];
export const THEME_COLORS: readonly ThemeColor[] = ["black", "brown", "red", "orange", "yellow", "green", "teal", "blue", "purple", "pink"];
export const THEME_FEATURES: readonly ThemeFeature[] = ["slider", "video", "movingBar", "headerCategories", "newsletter", "countdown", "shopTheLook"];
export const THEME_INDUSTRIES: readonly IndustryCode[] = INDUSTRY_CODES;
/** "newest" (the last added or updated first) is the default (owner, 2026-12-08: always sort the themes by most updated). */
export const THEME_SORTS = ["newest", "featured", "name"] as const;
export type ThemeSort = (typeof THEME_SORTS)[number];

export type ThemeFilters = {
  /** As typed; trimmed when it goes in the URL. */
  q: string;
  industries: IndustryCode[];
  niche: string | null;
  styles: TemplateStyle[];
  colors: ThemeColor[];
  features: ThemeFeature[];
  sort: ThemeSort;
};

export const EMPTY_THEME_FILTERS: ThemeFilters = { q: "", industries: [], niche: null, styles: [], colors: [], features: [], sort: "newest" };

/** The longest search we keep; the search field has the same limit. */
export const THEME_SEARCH_MAX = 80;

/** The groups where several options can be picked, with each option in its fixed order. */
const OPTIONS = { industries: THEME_INDUSTRIES, styles: THEME_STYLES, colors: THEME_COLORS, features: THEME_FEATURES } as const;
export type ThemeFacet = keyof typeof OPTIONS;
const FACETS = Object.keys(OPTIONS) as ThemeFacet[];
const PARAMS: Record<ThemeFacet, string> = { industries: "industry", styles: "style", colors: "color", features: "feature" };
/** Every query parameter above; a page keeps any other one (utm_source) as it is. */
export const THEME_FILTER_PARAMS: readonly string[] = ["q", "niche", "sort", ...Object.values(PARAMS)];

/** The known values among `values`, once each, in the list's order. */
const known = <T extends string>(list: readonly T[], values: readonly string[]): T[] => list.filter((value) => values.includes(value));

export function parseThemeFilters(search: string | URLSearchParams, themes: readonly Pick<ThemeListItem, "category" | "niches">[]): ThemeFilters {
  const params = new URLSearchParams(search);
  const picked = <T extends string>(facet: ThemeFacet, list: readonly T[]) => known(list, (params.get(PARAMS[facet]) ?? "").split(","));
  const industries = picked("industries", THEME_INDUSTRIES);
  const niche = params.get("niche");
  const owner = niche ? themes.find((theme) => theme.niches.some(({ id }) => id === niche) && (!industries.length || industries.includes(theme.category))) : undefined;
  return {
    q: (params.get("q") ?? "").trim().slice(0, THEME_SEARCH_MAX).trim(),
    industries: owner ? [owner.category] : industries,
    niche: owner ? niche : null,
    styles: picked("styles", THEME_STYLES),
    colors: picked("colors", THEME_COLORS),
    features: picked("features", THEME_FEATURES),
    sort: THEME_SORTS.find((sort) => sort === params.get("sort")) ?? "newest",
  };
}

/** The filters as a query, without the ones at their default. */
export function writeThemeFilters(filters: ThemeFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.industries.length) params.set("industry", filters.industries.join(","));
  if (filters.niche) params.set("niche", filters.niche);
  for (const facet of ["styles", "colors", "features"] as const) if (filters[facet].length) params.set(PARAMS[facet], filters[facet].join(","));
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  return params;
}

// ── Search ──────────────────────────────────────────────────────────────────

/** The docs search's spelling (alef, taa marbuta, tatweel, harakat, digits), plus hamza on waw, yaa and alone; words only. */
function words(value: string): string[] {
  return normalizeDocsSearch(value)
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ء/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** "السيارة" and "بالسيارة" are also found as "سيارة". */
const ARTICLE = /^(?:[وبكف]?ال|لل)(?=.{3})/;

/** Texts → the words a search can match, each once. */
export function themeSearchText(texts: readonly (string | null | undefined)[]): string {
  const all = texts.flatMap((text) => words(text ?? "")).flatMap((word) => [word, word.replace(ARTICLE, "")]);
  return [...new Set(all)].join(" ");
}

type Searchable = { search: string };

/**
 * What a search keeps of `items` (each with its themeSearchText): those that
 * have every typed word. A word that some item has as it is, or in the plural,
 * must be there whole, so "car" doesn't bring "skin care"; a word still being
 * typed ("perf") matches the start of one.
 */
export function searchIn(items: readonly Searchable[], query: string): (item: Searchable) => boolean {
  const tests = words(query).map((word) => {
    const forms = [word, word.replace(ARTICLE, "")];
    const whole = ({ search }: Searchable) => forms.some((form) => [form, `${form}s`, `${form}es`].some((exact) => ` ${search} `.includes(` ${exact} `)));
    const start = ({ search }: Searchable) => forms.some((form) => ` ${search}`.includes(` ${form}`));
    return items.some(whole) ? whole : start;
  });
  return (item) => tests.every((test) => test(item));
}

// ── Filtering ───────────────────────────────────────────────────────────────

/** Does the theme pass every group except `skip`? The trade belongs to the industries group; the search is tested first (searchIn). */
function passes(theme: ThemeListItem, filters: ThemeFilters, skip?: ThemeFacet | "niche"): boolean {
  const { industries, niche, styles, colors, features } = filters;
  return (
    (skip === "industries" || !industries.length || industries.includes(theme.category)) &&
    (skip === "industries" || skip === "niche" || !niche || theme.niches.some(({ id }) => id === niche)) &&
    (skip === "styles" || !styles.length || styles.some((style) => theme.facts.styles.includes(style))) &&
    (skip === "colors" || !colors.length || colors.includes(theme.facts.color)) &&
    (skip === "features" || !features.length || features.some((feature) => theme.facts.features.includes(feature)))
  );
}

/**
 * The themes the filters list. "featured" is the order they came in (getThemes); "newest" the
 * last added or given a new version first (TEMPLATE_RELEASES), a higher sortOrder first on the
 * same day; "name" A to Z.
 */
export function filterThemes<T extends ThemeListItem>(themes: readonly T[], filters: ThemeFilters, locale: string): T[] {
  const list = themes.filter(searchIn(themes, filters.q)).filter((theme) => passes(theme, filters));
  if (filters.sort === "newest") return list.sort((a, b) => (b.releasedAt ?? "").localeCompare(a.releasedAt ?? "") || b.sortOrder - a.sortOrder);
  if (filters.sort === "name") {
    const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true });
    return list.sort((a, b) => collator.compare(a.name, b.name));
  }
  return list;
}

const has = (theme: ThemeListItem, facet: ThemeFacet, value: string): boolean => {
  if (facet === "industries") return theme.category === value;
  if (facet === "colors") return theme.facts.color === value;
  return (theme.facts[facet] as readonly string[]).includes(value);
};

/** How many themes each option would give with the other groups as they are. */
export function facetCounts(themes: readonly ThemeListItem[], filters: ThemeFilters): Record<ThemeFacet, Record<string, number>> {
  const found = themes.filter(searchIn(themes, filters.q));
  const count = (facet: ThemeFacet) => {
    const pool = found.filter((theme) => passes(theme, filters, facet));
    return Object.fromEntries(OPTIONS[facet].map((value) => [value, pool.filter((theme) => has(theme, facet, value)).length]));
  };
  return { industries: count("industries"), styles: count("styles"), colors: count("colors"), features: count("features") };
}

export type ThemeFacetOptions = { industries: IndustryCode[]; styles: TemplateStyle[]; colors: ThemeColor[]; features: ThemeFeature[] };

/** The options worth showing: those some theme has, and none for a group left with a single one. */
export function facetOptions(themes: readonly ThemeListItem[]): ThemeFacetOptions {
  const pick = <T extends string>(facet: ThemeFacet, list: readonly T[]) => {
    const used = list.filter((value) => themes.some((theme) => has(theme, facet, value)));
    return used.length > 1 ? used : [];
  };
  return {
    industries: pick("industries", THEME_INDUSTRIES),
    styles: pick("styles", THEME_STYLES),
    colors: pick("colors", THEME_COLORS),
    features: pick("features", THEME_FEATURES),
  };
}

/** `search`: its themes' words, so "فستان" also finds the trade "فساتين". */
export type ThemeNicheOption = { id: string; name: string; industry: IndustryCode; count: number; search: string };

/** The trades of the picked industries (all of them when none is picked), in industry order, with their counts. */
export function nicheOptions(themes: readonly ThemeListItem[], filters: ThemeFilters): ThemeNicheOption[] {
  const inSearch = searchIn(themes, filters.q);
  const options = new Map<string, ThemeNicheOption>();
  for (const industry of filters.industries.length ? filters.industries : THEME_INDUSTRIES) {
    for (const theme of themes.filter(({ category }) => category === industry)) {
      const count = inSearch(theme) && passes(theme, filters, "niche") ? 1 : 0;
      for (const { id, name } of theme.niches) {
        const before = options.get(id);
        options.set(id, { id, name, industry, count: (before?.count ?? 0) + count, search: `${before?.search ?? ""} ${theme.search}`.trim() });
      }
    }
  }
  return [...options.values()];
}

// ── Changes ─────────────────────────────────────────────────────────────────

/** Adds or removes one option, in the list's order. An industry also drops the picked trade. */
export function toggleOption(filters: ThemeFilters, facet: ThemeFacet, value: string): ThemeFilters {
  const current: readonly string[] = filters[facet];
  const next = current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value];
  return { ...filters, [facet]: known<string>(OPTIONS[facet], next), ...(facet === "industries" && { niche: null }) };
}

export const toggleIndustry = (filters: ThemeFilters, code: IndustryCode): ThemeFilters => toggleOption(filters, "industries", code);

/** One trade and its industry, or no trade (the industry stays). */
export function pickNiche(filters: ThemeFilters, option: Pick<ThemeNicheOption, "id" | "industry"> | null): ThemeFilters {
  return option ? { ...filters, industries: [option.industry], niche: option.id } : { ...filters, niche: null };
}

/** The choices to show on the Filters button and as chips: a trade stands for its industry too. The search is not one. */
export function activeFilterCount(filters: ThemeFilters): number {
  return FACETS.reduce((sum, facet) => sum + filters[facet].length, 0);
}

/** Every picked option off. The search and the sort stay: they have their own controls. */
export const clearOptions = (filters: ThemeFilters): ThemeFilters => ({ ...EMPTY_THEME_FILTERS, q: filters.q, sort: filters.sort });
