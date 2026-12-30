/** tallaby.com/changelog (ROADMAP.md F-137): one entry per live change, in Arabic and English. */

export const CHANGELOG_LOCALES = ["ar", "en"] as const;

export const CHANGELOG_KINDS = ["new", "improved"] as const;
export type ChangelogKind = (typeof CHANGELOG_KINDS)[number];

/**
 * The lucide icons an entry may name in `icon` (its card's fallback when it has
 * no image, and the card script's illustration when it has no art). A short
 * list, so the page imports only these; add one here and in changelog-icon.tsx.
 */
export const CHANGELOG_ICONS = [
  "bell",
  "book-open",
  "boxes",
  "credit-card",
  "file-text",
  "folder-tree",
  "gift",
  "globe",
  "layout-grid",
  "megaphone",
  "message-circle",
  "package-plus",
  "palette",
  "rocket",
  "ruler",
  "settings",
  "shopping-bag",
  "sparkles",
  "store",
  "tag",
  "truck",
  "wand-sparkles",
  "whatsapp",
  "zap",
] as const;
export type ChangelogIconName = (typeof CHANGELOG_ICONS)[number];

export type ChangelogFrontMatter = {
  title: string;
  /** One line, also the meta description and the RSS description. */
  summary: string;
  /** YYYY-MM-DD, the day it went live (Cairo). */
  date: string;
  kind: ChangelogKind;
  /** ROADMAP.md id, e.g. "F-127". Never shown. */
  roadmap?: string;
  /** docs.tallaby.com path without a language, e.g. "/apps/size-chart". */
  docs?: string;
  icon?: ChangelogIconName;
};

export type ChangelogEntry = ChangelogFrontMatter & {
  /** kebab-case English, the same in both languages; it is the URL. */
  slug: string;
  /** Markdown after the front matter. */
  body: string;
  /** "/changelog/<slug>.<locale>.webp" when that file exists, else null (the page shows an icon card). */
  image: string | null;
};
