import type { TemplateStyle } from "@workspace/store-sections/templates";
import type { IndustryCode } from "@/lib/marketing/templates.data";
import { collectionThemes, themeCollections } from "./theme-collections";
import { INDUSTRY_COVERS, THEME_PICKS } from "./themes-picks";
import type { ThemeListItem } from "./themes.types";

const TOP = 6;
const RELEASES_PER_ROW = 5;
const PER_STYLE = 4;
const WALL_ROWS = 2;
const WALL_PER_ROW = 9;

export type HomeShowcase<T> = {
  /** The newest themes; they lead the first moving row. */
  hero: T[];
  /** The moving rows of the first screen: the newest, then themes the rest of the page doesn't show, a different industry each. */
  wall: T[][];
  industries: { id: string; code: IndustryCode; cover: T }[];
  top: T[];
  latest: T[];
  styles: { id: string; style: TemplateStyle; total: number; themes: T[] }[];
};

/** One theme of each industry, then the second of each, and so on: neighbours never look alike. */
function mixIndustries<T extends ThemeListItem>(themes: readonly T[]): T[] {
  const seen = new Map<string, number>();
  return themes
    .map((theme) => {
      const turn = seen.get(theme.category) ?? 0;
      seen.set(theme.category, turn + 1);
      return { theme, turn };
    })
    .sort((a, b) => a.turn - b.turn)
    .map(({ theme }) => theme);
}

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

  // Reserve the newest additions and updates before choosing industry covers and picks.
  const newest = collectionThemes(themes, { id: "new", kind: "new" });
  const hero = take(newest, RELEASES_PER_ROW);
  const latest = take(newest.slice(RELEASES_PER_ROW), RELEASES_PER_ROW);
  const industries = collections.flatMap((collection) => {
    if (collection.kind !== "industry") return [];
    const own = collectionThemes(themes, collection);
    const [cover] = take([...own.filter(({ id }) => id === INDUSTRY_COVERS[collection.value]), ...own], 1);
    return cover ? [{ id: collection.id, code: collection.value, cover }] : [];
  });
  const top = take(named(THEME_PICKS), TOP);
  const styles = collections.flatMap((collection) => {
    if (collection.kind !== "style") return [];
    const own = collectionThemes(themes, collection);
    return [{ id: collection.id, style: collection.value, total: own.length, themes: take(own, PER_STYLE) }];
  });
  const rest = take(mixIndustries(themes.filter((theme) => !hero.includes(theme))), WALL_ROWS * WALL_PER_ROW - hero.length);
  const wallThemes = [...hero, ...rest];
  const wall = Array.from({ length: WALL_ROWS }, (_, row) => wallThemes.slice(row * WALL_PER_ROW, (row + 1) * WALL_PER_ROW));
  return { hero, wall, industries, top, latest, styles };
}
