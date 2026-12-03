import { cache } from "react";
import { cacheProfiles, createCachedQuery, templateTags } from "@workspace/cache";
import { offeredTemplates } from "@workspace/lib/store-sites/server";
import { getNiche, themeFacts, type ThemeFacts } from "@workspace/store-sections/templates";
import { getTemplateGallery, getTemplateNicheTabs } from "@/lib/marketing/templates.server";
import { THEME_INDUSTRIES, themeSearchText } from "./theme-filters.lib";
import { INDUSTRY_COLLECTIONS } from "./theme-industries";
import { picksFirst } from "./themes-picks";
import type { ThemeEntry, ThemeListItem } from "./themes.types";

export type { ThemeEntry, ThemeListItem } from "./themes.types";

/** Cached because each template's config has to be built first; a deploy brings changes. */
const getCachedFacts = createCachedQuery({
  name: "marketing:theme-facts:v1",
  ttl: cacheProfiles.taxonomy,
  perDeploy: true,
  tags: () => [templateTags.catalog()],
  query: async (): Promise<Record<string, ThemeFacts>> => Object.fromEntries(offeredTemplates().map((template) => [template.key, themeFacts(template)])),
});

/**
 * Every theme of themes.tallaby.com (the tallaby.com gallery's templates, all
 * free) in the "featured" order: our picks, then the catalog's order.
 */
export const getThemes = cache(async (locale: string): Promise<ThemeEntry[]> => {
  const [gallery, tabs, facts] = await Promise.all([getTemplateGallery(locale), getTemplateNicheTabs(locale), getCachedFacts()]);
  const templates = new Map(offeredTemplates().map((template) => [template.key, template]));
  const themes = gallery.flatMap((entry): ThemeEntry[] => {
    const template = templates.get(entry.id);
    const themeFact = facts[entry.id];
    if (!template || !themeFact) return [];
    const niches = tabs.filter((tab) => tab.looks.includes(entry.id)).map(({ id, name }) => ({ id, name }));
    const search = themeSearchText([
      ...Object.values(template.name),
      ...Object.values(template.description),
      // What people call the things these trades sell ("فستان", "سواريه"), from the niche list.
      ...niches.flatMap(({ id }) => {
        const niche = getNiche(id);
        return niche ? [niche.name.ar, niche.name.en, ...niche.keywords.ar, ...niche.keywords.en] : [];
      }),
    ]);
    return [{ ...entry, facts: themeFact, niches, edition: entry.shot?.edition ?? null, search }];
  });
  return picksFirst(themes);
});

/** The part of a theme the list page sends to the browser. */
export const themeListItem = ({ id, name, category, sortOrder, shot, facts, niches, edition, search }: ThemeEntry): ThemeListItem => ({
  id,
  name,
  category,
  sortOrder,
  shot,
  facts,
  niches,
  edition,
  search,
});

/** The industries that have themes, in the filters' order, with their collection pages (header menu, home page). */
export const getThemeIndustries = cache(async (locale: string) => {
  const gallery = await getTemplateGallery(locale);
  return THEME_INDUSTRIES.filter((code) => gallery.some((entry) => entry.category === code)).map((code) => ({ code, path: `/collections/${INDUSTRY_COLLECTIONS[code]}` }));
});
