import type { TemplateStyle } from "@workspace/store-sections/templates";
import type { IndustryCode } from "@/lib/marketing/template-filters.lib";
import { EMPTY_THEME_FILTERS, THEME_INDUSTRIES, THEME_STYLES, filterThemes, writeThemeFilters, type ThemeFilters } from "./theme-filters.lib";
import { INDUSTRY_COLLECTIONS } from "./theme-industries";
import type { ThemeListItem } from "./themes.types";

/**
 * The landing pages at /collections/<id>: the latest themes, one page per
 * industry and one per style. Their titles and texts are in
 * `themes.collections.<id>` of the messages. Ids are permanent once live.
 */
export type ThemeCollection = { id: string; kind: "new" } | { id: string; kind: "industry"; value: IndustryCode } | { id: string; kind: "style"; value: TemplateStyle };

export const NEW_COLLECTION_SIZE = 12;

export const STYLE_COLLECTIONS: Record<TemplateStyle, string> = {
  luxe: "luxury",
  bold: "bold",
  warm: "warm",
  minimal: "minimal",
  playful: "playful",
  classic: "classic",
};

export const collectionPath = (id: string) => `/collections/${id}`;

type Themes = readonly ThemeListItem[];

/** Every collection with a theme in it. */
export function themeCollections(themes: Themes): ThemeCollection[] {
  return [
    { id: "new", kind: "new" },
    ...THEME_INDUSTRIES.filter((code) => themes.some((theme) => theme.category === code)).map((value) => ({ id: INDUSTRY_COLLECTIONS[value], kind: "industry" as const, value })),
    ...THEME_STYLES.filter((style) => themes.some((theme) => theme.facts.styles.includes(style))).map((value) => ({ id: STYLE_COLLECTIONS[value], kind: "style" as const, value })),
  ];
}

export const findCollection = (themes: Themes, id: string): ThemeCollection | null => themeCollections(themes).find((collection) => collection.id === id) ?? null;

function collectionFilters(collection: ThemeCollection): ThemeFilters {
  if (collection.kind === "new") return { ...EMPTY_THEME_FILTERS, sort: "newest" };
  return collection.kind === "industry" ? { ...EMPTY_THEME_FILTERS, industries: [collection.value] } : { ...EMPTY_THEME_FILTERS, styles: [collection.value] };
}

/** /themes with the collection's filter on ("new": the newest first). */
export const collectionListPath = (collection: ThemeCollection): string => `/themes?${writeThemeFilters(collectionFilters(collection))}`;

/** The collection's themes, as the filtered list orders them. */
export function collectionThemes<T extends ThemeListItem>(themes: readonly T[], collection: ThemeCollection): T[] {
  const own = filterThemes(themes, collectionFilters(collection), "en");
  return collection.kind === "new" ? own.slice(0, NEW_COLLECTION_SIZE) : own;
}

/** Other themes to look at: the same trade first, then the same industry, then a shared style. */
export function similarThemes<T extends ThemeListItem>(themes: readonly T[], theme: ThemeListItem, count: number): T[] {
  const score = (other: T) =>
    (other.niches.some(({ id }) => theme.niches.some((niche) => niche.id === id)) ? 4 : 0) +
    (other.category === theme.category ? 2 : 0) +
    (other.facts.styles.some((style) => theme.facts.styles.includes(style)) ? 1 : 0);
  return themes
    .filter((other) => other.id !== theme.id)
    .sort((a, b) => score(b) - score(a))
    .slice(0, count);
}
