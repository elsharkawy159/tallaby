import type { IndustryCode } from "@/lib/marketing/templates.data";

/**
 * Our hand-picked themes, best first: they lead /themes and are the home
 * page's "Top themes". Chosen by eye from the screenshots, each from a
 * different trade, with colours and styles that vary along the row.
 */
export const THEME_PICKS: readonly string[] = [
  "shanta",
  "loaf",
  "saat",
  "sports-bold",
  "pure",
  "arena",
  "fashion-luxe",
  "qahwa",
  "basecamp",
  "jewelry-luxe",
  "mafrash",
  "kids-bold",
];

/** The picks first, in their order, then the rest as they were. */
export function picksFirst<T extends { id: string }>(themes: readonly T[]): T[] {
  const rank = (theme: T) => (THEME_PICKS.includes(theme.id) ? THEME_PICKS.indexOf(theme.id) : THEME_PICKS.length);
  return [...themes].sort((a, b) => rank(a) - rank(b));
}

/** The home page's opening row, in order: pictures that read at a glance, each a different colour. None of them is a pick. */
export const HERO_THEMES: readonly string[] = ["hadaya", "furniture-luxe", "tasfya", "streetwear", "lahma"];

/** The theme whose picture stands for each industry on the home page. */
export const INDUSTRY_COVERS: Record<IndustryCode, string> = {
  fa: "fashion-warm",
  el: "shasha",
  be: "beauty-bold",
  ho: "sufra",
  fo: "souq",
  jw: "zahra",
  ki: "farha",
  sp: "stride",
  au: "garagy",
  ac: "volt",
  ge: "gifts-luxe",
  la: "khodra",
};
