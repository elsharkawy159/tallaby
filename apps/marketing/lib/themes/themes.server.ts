import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { templateTags } from "@workspace/cache";
import { offeredTemplates } from "@workspace/lib/store-sites/server";
import { themeRating } from "@workspace/lib/theme-reviews";
import { getNiche, templateReleasedAt, themeFacts, type ThemeFacts } from "@workspace/store-sections/templates";
import { getTemplateGallery, getTemplateNicheTabs } from "@/lib/marketing/templates.server";
import { THEME_INDUSTRIES, themeSearchText } from "./theme-filters.lib";
import { INDUSTRY_COLLECTIONS } from "./theme-industries";
import { THEME_SHOWN_AS } from "./theme-shown-as";
import { getThemeReviews } from "./theme-reviews.server";
import { picksFirst } from "./themes-picks";
import type { ThemeEntry, ThemeListItem } from "./themes.types";

export type { ThemeEntry, ThemeListItem } from "./themes.types";

/** Cached a day because each template's config has to be built first; a deploy brings changes. */
async function getCachedFacts(): Promise<Record<string, ThemeFacts>> {
  "use cache";
  cacheLife("day");
  cacheTag(templateTags.catalog());
  return Object.fromEntries(offeredTemplates().map((template) => [template.key, themeFacts(template)]));
}

/**
 * Every theme of themes.tallaby.com (the tallaby.com gallery's templates, all
 * free) in the "featured" order: our picks, then the catalog's order.
 */
export const getThemes = cache(async (locale: string): Promise<ThemeEntry[]> => {
  const [gallery, tabs, facts, reviews] = await Promise.all([getTemplateGallery(locale), getTemplateNicheTabs(locale), getCachedFacts(), getThemeReviews()]);
  const templates = new Map(offeredTemplates().map((template) => [template.key, template]));
  const themes = gallery.flatMap((entry): ThemeEntry[] => {
    const template = templates.get(entry.id);
    const themeFact = facts[entry.id];
    if (!template || !themeFact) return [];
    const shownAs = THEME_SHOWN_AS[entry.id];
    const niches = tabs.filter((tab) => (shownAs ? tab.id === shownAs.niche : tab.looks.includes(entry.id))).map(({ id, name }) => ({ id, name }));
    const search = themeSearchText([
      ...Object.values(template.name),
      ...Object.values(template.description),
      // What people call the things these trades sell ("فستان", "سواريه"), from the niche list.
      ...niches.flatMap(({ id }) => {
        const niche = getNiche(id);
        return niche ? [niche.name.ar, niche.name.en, ...niche.keywords.ar, ...niche.keywords.en] : [];
      }),
    ]);
    return [{ ...entry, category: shownAs?.category ?? entry.category, facts: themeFact, niches, edition: entry.shot?.edition ?? null, search, releasedAt: templateReleasedAt(entry.id), rating: themeRating(reviews.filter(({ themeKey }) => themeKey === entry.id).map(({ rating }) => rating)) }];
  });
  return picksFirst(themes);
});

/** The part of a theme the list page sends to the browser. */
export const themeListItem = ({ id, name, category, sortOrder, shot, facts, niches, edition, search, releasedAt, rating }: ThemeEntry): ThemeListItem => ({
  id,
  name,
  category,
  sortOrder,
  shot,
  facts,
  niches,
  edition,
  search,
  releasedAt,
  rating,
});

/** The industries that have themes, in the filters' order, with their collection pages (header menu, home page). */
export const getThemeIndustries = cache(async (locale: string) => {
  const themes = await getThemes(locale);
  return THEME_INDUSTRIES.filter((code) => themes.some((theme) => theme.category === code)).map((code) => ({ code, path: `/collections/${INDUSTRY_COLLECTIONS[code]}` }));
});
