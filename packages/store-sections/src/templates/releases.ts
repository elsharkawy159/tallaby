/**
 * When each template went public and when its current version did, for the
 * "newest" order of themes.tallaby.com (home page "Latest", /collections/new,
 * /themes?sort=newest). Every template in `CODE_TEMPLATES` has a row, and its
 * `version` must match the template's (`releases.test.ts`): bumping a version
 * means setting `updated` to the day it ships, and a new template gets a row
 * with the day it ships as `added`. Dates are Cairo days (YYYY-MM-DD).
 * Seeded from git history on 2026-12-06 (folder added, last `version:` change).
 */
export type TemplateRelease = {
  /** The template's `version` this row describes. */
  version: number;
  /** The day it was first added to the gallery. */
  added: string;
  /** The day its current version shipped, when later than `added`. */
  updated?: string;
};

export const TEMPLATE_RELEASES: Readonly<Record<string, TemplateRelease>> = {
  "tallaby-classic": { version: 11, added: "2026-10-19", updated: "2026-12-15" },
  "streetwear": { version: 8, added: "2026-10-20", updated: "2026-12-15" },
  "kasr": { version: 8, added: "2026-10-20", updated: "2026-12-15" },
  "techhub": { version: 6, added: "2026-10-20", updated: "2026-12-15" },
  "volt": { version: 9, added: "2026-10-20", updated: "2026-12-15" },
  "arena": { version: 9, added: "2026-10-20", updated: "2026-12-15" },
  "pure": { version: 8, added: "2026-10-20", updated: "2026-12-13" },
  "botanica": { version: 8, added: "2026-10-20", updated: "2026-12-15" },
  "sizzle": { version: 6, added: "2026-10-20", updated: "2026-12-15" },
  "loaf": { version: 8, added: "2026-10-20", updated: "2026-12-13" },
  "roast": { version: 8, added: "2026-10-20", updated: "2026-12-15" },
  "karat": { version: 7, added: "2026-10-20", updated: "2026-12-15" },
  "fadda": { version: 8, added: "2026-10-20", updated: "2026-12-15" },
  "bambino": { version: 7, added: "2026-10-20", updated: "2026-12-15" },
  "doodle": { version: 7, added: "2026-10-20", updated: "2026-12-15" },
  "hekaya": { version: 7, added: "2026-10-20", updated: "2026-12-15" },
  "stride": { version: 6, added: "2026-10-20", updated: "2026-12-15" },
  "core": { version: 7, added: "2026-10-20", updated: "2026-12-15" },
  "basecamp": { version: 8, added: "2026-10-20", updated: "2026-12-15" },
  "garage": { version: 8, added: "2026-10-20", updated: "2026-12-15" },
  "moto": { version: 7, added: "2026-10-20", updated: "2026-12-15" },
  "sufra": { version: 9, added: "2026-10-23", updated: "2026-12-15" },
  "hadaya": { version: 6, added: "2026-10-23", updated: "2026-12-15" },
  "ghorza": { version: 7, added: "2026-10-23", updated: "2026-12-15" },
  "zay": { version: 7, added: "2026-10-21", updated: "2026-12-15" },
  "sitara": { version: 6, added: "2026-10-21", updated: "2026-12-15" },
  "shanta": { version: 7, added: "2026-10-21", updated: "2026-12-15" },
  "tasfya": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "kabl": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "zaki": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "saa": { version: 6, added: "2026-10-21", updated: "2026-12-15" },
  "nada": { version: 6, added: "2026-10-21", updated: "2026-12-15" },
  "barber": { version: 7, added: "2026-10-21", updated: "2026-12-15" },
  "matbakh": { version: 6, added: "2026-10-21", updated: "2026-12-15" },
  "fokhar": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "tawla": { version: 6, added: "2026-10-21", updated: "2026-12-15" },
  "tanzim": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "qahwa": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "khodar": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "lahma": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "halawa": { version: 5, added: "2026-10-21", updated: "2026-12-15" },
  "atara": { version: 9, added: "2026-10-21", updated: "2026-12-15" },
  "bunn": { version: 7, added: "2026-10-21", updated: "2026-12-15" },
  "zarea": { version: 6, added: "2026-10-21", updated: "2026-12-15" },
  "mafrash": { version: 7, added: "2026-10-21", updated: "2026-12-15" },
  "rokn": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "zahra": { version: 7, added: "2026-10-21", updated: "2026-12-15" },
  "saat": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "yoga": { version: 6, added: "2026-10-21", updated: "2026-12-15" },
  "koora": { version: 7, added: "2026-10-21", updated: "2026-12-15" },
  "darraga": { version: 7, added: "2026-10-21", updated: "2026-12-15" },
  "sabaha": { version: 6, added: "2026-10-21", updated: "2026-12-15" },
  "tyre": { version: 7, added: "2026-10-21", updated: "2026-12-15" },
  "zeina": { version: 5, added: "2026-10-21", updated: "2026-12-15" },
  "kahraba": { version: 7, added: "2026-10-21", updated: "2026-12-15" },
  "safar": { version: 5, added: "2026-10-21", updated: "2026-12-15" },
  "garagy": { version: 6, added: "2026-10-21", updated: "2026-12-15" },
  "shasha": { version: 7, added: "2026-10-23", updated: "2026-12-15" },
  "ward": { version: 6, added: "2026-10-23", updated: "2026-12-15" },
  "beity": { version: 6, added: "2026-10-23", updated: "2026-12-15" },
  "souq": { version: 6, added: "2026-10-23", updated: "2026-12-15" },
  "kholkhal": { version: 6, added: "2026-10-23", updated: "2026-12-15" },
  "farha": { version: 7, added: "2026-10-23", updated: "2026-12-15" },
  "furniture-luxe": { version: 4, added: "2026-10-28", updated: "2026-12-15" },
  "fashion-luxe": { version: 7, added: "2026-10-28", updated: "2026-12-13" },
  "fashion-bold": { version: 5, added: "2026-10-28", updated: "2026-12-15" },
  "fashion-warm": { version: 4, added: "2026-10-28", updated: "2026-12-15" },
  "electronics-luxe": { version: 4, added: "2026-10-28", updated: "2026-12-15" },
  "kids-luxe": { version: 3, added: "2026-10-28", updated: "2026-12-15" },
  "kids-bold": { version: 4, added: "2026-10-28", updated: "2026-12-15" },
  "kids-warm": { version: 4, added: "2026-10-28", updated: "2026-12-15" },
  "beauty-luxe": { version: 4, added: "2026-10-28", updated: "2026-12-15" },
  "beauty-bold": { version: 4, added: "2026-10-28", updated: "2026-12-15" },
  "grocery-luxe": { version: 3, added: "2026-10-28", updated: "2026-12-15" },
  "grocery-warm": { version: 4, added: "2026-10-28", updated: "2026-12-15" },
  "perfumes-bold": { version: 4, added: "2026-10-28", updated: "2026-12-15" },
  "jewelry-luxe": { version: 5, added: "2026-10-28", updated: "2026-12-15" },
  "jewelry-warm": { version: 6, added: "2026-10-28", updated: "2026-12-15" },
  "gifts-luxe": { version: 3, added: "2026-10-28", updated: "2026-12-15" },
  "gifts-warm": { version: 4, added: "2026-10-28", updated: "2026-12-15" },
  "sports-luxe": { version: 5, added: "2026-10-28", updated: "2026-12-15" },
  "sports-bold": { version: 5, added: "2026-10-28", updated: "2026-12-15" },
  "wasla": { version: 4, added: "2026-10-30", updated: "2026-12-15" },
  "vella": { version: 5, added: "2026-10-30", updated: "2026-12-15" },
  "yasmin": { version: 1, added: "2026-12-05" },
  "noura": { version: 1, added: "2026-12-05" },
  "dafa": { version: 1, added: "2026-12-05" },
  "mihna": { version: 1, added: "2026-12-05" },
  "jouri": { version: 1, added: "2026-12-08" },
  "tabkha": { version: 1, added: "2026-12-16" },
  "sakina": { version: 1, added: "2026-12-16" },
  "idda": { version: 1, added: "2026-12-16" },
  "nazafa": { version: 1, added: "2026-12-16" },
  "mawja": { version: 1, added: "2026-12-16" },
  "khayt": { version: 1, added: "2026-12-16" },
  "alwan": { version: 1, added: "2026-12-16" },
  "safi": { version: 1, added: "2026-12-16" },
  "tiraz": { version: 1, added: "2026-12-16" },
  "sibgha": { version: 1, added: "2026-12-16" },
  "burum": { version: 1, added: "2026-12-16" },
  "duha": { version: 1, added: "2026-12-16" },
  "siyyan": { version: 1, added: "2026-12-16" },
  "haffa": { version: 1, added: "2026-12-16" },
  "khusla": { version: 1, added: "2026-12-17" },
  "riwaq": { version: 1, added: "2026-12-17" },
  "hindam": { version: 1, added: "2026-12-17" },
  "anbar": { version: 1, added: "2026-12-17" },
  "ghasool": { version: 1, added: "2026-12-17" },
  "mirah": { version: 1, added: "2026-12-17" },
  "ishara": { version: 1, added: "2026-12-17" },
  "wamda": { version: 1, added: "2026-12-17" },
  "ghilaf": { version: 1, added: "2026-12-17" },
  "hibr": { version: 1, added: "2026-12-18" },
  "buqja": { version: 1, added: "2026-12-18" },
  "sinnara": { version: 1, added: "2026-12-18" },
  "khuzama": { version: 1, added: "2026-12-18" },
  "mahd": { version: 1, added: "2026-12-18" },
  "razaz": { version: 1, added: "2026-12-18" },
  "liwan": { version: 1, added: "2026-12-18" },
  "kotshena": { version: 1, added: "2026-12-25" },
  "khodra": { version: 1, added: "2026-12-05" },
};

/** The day a template or its latest version shipped; null for a template with no row. */
export function templateReleasedAt(key: string): string | null {
  const release = TEMPLATE_RELEASES[key];
  return release ? (release.updated ?? release.added) : null;
}

/**
 * Every theme list's order (owner, 2026-12-08: "always sort the themes by most
 * updated" on the dashboard Templates page, tallaby.com and themes.tallaby.com):
 * the last added or updated first (`templateReleasedAt`), then the newer
 * template (a higher `sortOrder`); a template with no row goes last. Stable.
 */
export function sortByLatestRelease<T>(items: readonly T[], key: (item: T) => string, sortOrder: (item: T) => number = () => 0): T[] {
  return [...items].sort((a, b) => (templateReleasedAt(key(b)) ?? "").localeCompare(templateReleasedAt(key(a)) ?? "") || sortOrder(b) - sortOrder(a));
}
