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
  "tallaby-classic": { version: 10, added: "2026-10-19", updated: "2026-12-04" },
  "streetwear": { version: 8, added: "2026-10-20", updated: "2026-12-15" },
  "kasr": { version: 8, added: "2026-10-20", updated: "2026-12-15" },
  "techhub": { version: 6, added: "2026-10-20", updated: "2026-12-15" },
  "volt": { version: 9, added: "2026-10-20", updated: "2026-12-15" },
  "arena": { version: 9, added: "2026-10-20", updated: "2026-12-15" },
  "pure": { version: 8, added: "2026-10-20", updated: "2026-12-13" },
  "botanica": { version: 7, added: "2026-10-20", updated: "2026-11-26" },
  "sizzle": { version: 5, added: "2026-10-20", updated: "2026-11-26" },
  "loaf": { version: 8, added: "2026-10-20", updated: "2026-12-13" },
  "roast": { version: 7, added: "2026-10-20", updated: "2026-11-26" },
  "karat": { version: 7, added: "2026-10-20", updated: "2026-12-15" },
  "fadda": { version: 8, added: "2026-10-20", updated: "2026-12-15" },
  "bambino": { version: 6, added: "2026-10-20", updated: "2026-11-26" },
  "doodle": { version: 6, added: "2026-10-20", updated: "2026-11-26" },
  "hekaya": { version: 6, added: "2026-10-20", updated: "2026-11-26" },
  "stride": { version: 5, added: "2026-10-20", updated: "2026-11-26" },
  "core": { version: 6, added: "2026-10-20", updated: "2026-11-26" },
  "basecamp": { version: 7, added: "2026-10-20", updated: "2026-11-26" },
  "garage": { version: 7, added: "2026-10-20", updated: "2026-11-26" },
  "moto": { version: 6, added: "2026-10-20", updated: "2026-11-26" },
  "sufra": { version: 8, added: "2026-10-23", updated: "2026-11-26" },
  "hadaya": { version: 5, added: "2026-10-23", updated: "2026-11-26" },
  "ghorza": { version: 7, added: "2026-10-23", updated: "2026-12-15" },
  "zay": { version: 7, added: "2026-10-21", updated: "2026-12-15" },
  "sitara": { version: 6, added: "2026-10-21", updated: "2026-12-15" },
  "shanta": { version: 7, added: "2026-10-21", updated: "2026-12-15" },
  "tasfya": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "kabl": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "zaki": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "saa": { version: 6, added: "2026-10-21", updated: "2026-12-15" },
  "nada": { version: 5, added: "2026-10-21", updated: "2026-11-26" },
  "barber": { version: 6, added: "2026-10-21", updated: "2026-11-26" },
  "matbakh": { version: 5, added: "2026-10-21", updated: "2026-11-26" },
  "fokhar": { version: 7, added: "2026-10-21", updated: "2026-11-26" },
  "tawla": { version: 5, added: "2026-10-21", updated: "2026-11-26" },
  "tanzim": { version: 7, added: "2026-10-21", updated: "2026-11-26" },
  "qahwa": { version: 7, added: "2026-10-21", updated: "2026-11-26" },
  "khodar": { version: 7, added: "2026-10-21", updated: "2026-11-26" },
  "lahma": { version: 7, added: "2026-10-21", updated: "2026-11-26" },
  "halawa": { version: 4, added: "2026-10-21", updated: "2026-11-26" },
  "atara": { version: 8, added: "2026-10-21", updated: "2026-11-26" },
  "bunn": { version: 6, added: "2026-10-21", updated: "2026-11-26" },
  "zarea": { version: 5, added: "2026-10-21", updated: "2026-11-26" },
  "mafrash": { version: 6, added: "2026-10-21", updated: "2026-11-26" },
  "rokn": { version: 7, added: "2026-10-21", updated: "2026-11-26" },
  "zahra": { version: 7, added: "2026-10-21", updated: "2026-12-15" },
  "saat": { version: 8, added: "2026-10-21", updated: "2026-12-15" },
  "yoga": { version: 5, added: "2026-10-21", updated: "2026-11-26" },
  "koora": { version: 6, added: "2026-10-21", updated: "2026-11-26" },
  "darraga": { version: 6, added: "2026-10-21", updated: "2026-11-26" },
  "sabaha": { version: 5, added: "2026-10-21", updated: "2026-11-26" },
  "tyre": { version: 6, added: "2026-10-21", updated: "2026-11-26" },
  "zeina": { version: 4, added: "2026-10-21", updated: "2026-11-26" },
  "kahraba": { version: 6, added: "2026-10-21", updated: "2026-11-26" },
  "safar": { version: 5, added: "2026-10-21", updated: "2026-12-15" },
  "garagy": { version: 5, added: "2026-10-21", updated: "2026-11-26" },
  "shasha": { version: 7, added: "2026-10-23", updated: "2026-12-15" },
  "ward": { version: 5, added: "2026-10-23", updated: "2026-11-26" },
  "beity": { version: 5, added: "2026-10-23", updated: "2026-11-26" },
  "souq": { version: 5, added: "2026-10-23", updated: "2026-11-26" },
  "kholkhal": { version: 6, added: "2026-10-23", updated: "2026-12-15" },
  "farha": { version: 6, added: "2026-10-23", updated: "2026-11-26" },
  "furniture-luxe": { version: 3, added: "2026-10-28", updated: "2026-11-26" },
  "fashion-luxe": { version: 7, added: "2026-10-28", updated: "2026-12-13" },
  "fashion-bold": { version: 5, added: "2026-10-28", updated: "2026-12-15" },
  "fashion-warm": { version: 4, added: "2026-10-28", updated: "2026-12-15" },
  "electronics-luxe": { version: 4, added: "2026-10-28", updated: "2026-12-15" },
  "kids-luxe": { version: 2, added: "2026-10-28", updated: "2026-11-26" },
  "kids-bold": { version: 3, added: "2026-10-28", updated: "2026-11-26" },
  "kids-warm": { version: 3, added: "2026-10-28", updated: "2026-11-26" },
  "beauty-luxe": { version: 3, added: "2026-10-28", updated: "2026-11-26" },
  "beauty-bold": { version: 3, added: "2026-10-28", updated: "2026-11-26" },
  "grocery-luxe": { version: 2, added: "2026-10-28", updated: "2026-11-26" },
  "grocery-warm": { version: 3, added: "2026-10-28", updated: "2026-11-26" },
  "perfumes-bold": { version: 3, added: "2026-10-28", updated: "2026-11-26" },
  "jewelry-luxe": { version: 5, added: "2026-10-28", updated: "2026-12-15" },
  "jewelry-warm": { version: 6, added: "2026-10-28", updated: "2026-12-15" },
  "gifts-luxe": { version: 2, added: "2026-10-28", updated: "2026-11-26" },
  "gifts-warm": { version: 3, added: "2026-10-28", updated: "2026-11-26" },
  "sports-luxe": { version: 5, added: "2026-10-28", updated: "2026-12-15" },
  "sports-bold": { version: 5, added: "2026-10-28", updated: "2026-12-15" },
  "wasla": { version: 4, added: "2026-10-30", updated: "2026-12-15" },
  "vella": { version: 5, added: "2026-10-30", updated: "2026-12-15" },
  "yasmin": { version: 1, added: "2026-12-05" },
  "noura": { version: 1, added: "2026-12-05" },
  "dafa": { version: 1, added: "2026-12-05" },
  "mihna": { version: 1, added: "2026-12-05" },
  "jouri": { version: 1, added: "2026-12-08" },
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
