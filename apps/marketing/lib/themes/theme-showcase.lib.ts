import type { TemplateStyle } from "@workspace/store-sections/templates";
import type { IndustryCode } from "@/lib/marketing/template-filters.lib";
import { collectionThemes, themeCollections } from "./theme-collections";
import { HERO_THEMES, INDUSTRY_COVERS, THEME_PICKS } from "./themes-picks";
import type { ThemeListItem } from "./themes.types";

const TOP = 6;
const LATEST = 5;
const PER_STYLE = 4;

export type HomeShowcase<T> = {
  hero: T[];
  industries: { id: string; code: IndustryCode; cover: T }[];
  top: T[];
  latest: T[];
  styles: { id: string; style: TemplateStyle; total: number; themes: T[] }[];
};

/**
 * Which themes the home page shows where. A theme isn't repeated from one row
 * to the next while the next row still has others.
 */
export function homeShowcase<T extends ThemeListItem>(themes: readonly T[]): HomeShowcase<T> {
  const shown = new Set<string>();
  const take = (pool: readonly T[], count: number): T[] => {
    const fresh = [...pool.filter(({ id }) => !shown.has(id)), ...pool.filter(({ id }) => shown.has(id))].slice(0, count);
    for (const { id } of fresh) shown.add(id);
    return fresh;
  };
  const named = (ids: readonly string[]) => ids.flatMap((id) => themes.filter((theme) => theme.id === id));
  const collections = themeCollections(themes);

  // In the page's order: each row leaves out what the rows above it show.
  return {
    hero: take(named(HERO_THEMES), HERO_THEMES.length),
    industries: collections.flatMap((collection) => {
      if (collection.kind !== "industry") return [];
      const own = collectionThemes(themes, collection);
      const [cover] = take([...own.filter(({ id }) => id === INDUSTRY_COVERS[collection.value]), ...own], 1);
      return cover ? [{ id: collection.id, code: collection.value, cover }] : [];
    }),
    top: take(named(THEME_PICKS), TOP),
    latest: take(collectionThemes(themes, collections[0]!), LATEST),
    styles: collections.flatMap((collection) => {
      if (collection.kind !== "style") return [];
      const own = collectionThemes(themes, collection);
      return [{ id: collection.id, style: collection.value, total: own.length, themes: take(own, PER_STYLE) }];
    }),
  };
}
