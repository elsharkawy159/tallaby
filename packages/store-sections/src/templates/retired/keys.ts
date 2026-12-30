/**
 * Themes that left the gallery (ROADMAP F-179, docs/themes/roster.md) → the
 * theme that serves their trade now. No imports: request routing reads it too.
 * A theme leaves only when its trade still has a better one in the gallery.
 */
export const RETIRED_THEMES = {
  sitara: "riwaq",
  "fashion-warm": "burum",
  khusla: "botanica",
  mirah: "beauty-bold",
  ishara: "techhub",
  wamda: "kabl",
  ghilaf: "volt",
  buqja: "gifts-warm",
  sinnara: "tawla",
  anbar: "perfumes-bold",
  razaz: "perfumes-bold",
} as const satisfies Readonly<Record<string, string>>;

/** The theme that took a retired theme's place; undefined for any other key. */
export function replacementTheme(key: string): string | undefined {
  return Object.hasOwn(RETIRED_THEMES, key) ? RETIRED_THEMES[key as keyof typeof RETIRED_THEMES] : undefined;
}
