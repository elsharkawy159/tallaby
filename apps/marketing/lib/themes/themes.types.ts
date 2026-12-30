import type { ThemeFacts } from "@workspace/store-sections/templates";
import type { ThemeRating } from "@workspace/lib/theme-reviews";
import type { GalleryEntry } from "@/lib/marketing/templates.lib";

/** A theme on themes.tallaby.com. */
export type ThemeEntry = GalleryEntry & {
  facts: ThemeFacts;
  /** The trades it is made for (one today; none for Tallaby Classic). */
  niches: { id: string; name: string }[];
  /** The niche edition its screenshot shows; the demo and "Use this theme" take the same one. Null: its own content. */
  edition: string | null;
  /** Its names, trades and descriptions in both languages, ready for searchIn (theme-filters.lib.ts). */
  search: string;
  /** The day it or its latest version went public (TEMPLATE_RELEASES), for the "newest" order. Null: no record. */
  releasedAt: string | null;
  /** The average of its published reviews; null before there are 3 (F-122f). */
  rating: ThemeRating | null;
};

/** What the list page sends to the browser for each theme: its card and what the filters read. */
export type ThemeListItem = Pick<ThemeEntry, "id" | "name" | "category" | "sortOrder" | "shot" | "facts" | "niches" | "edition" | "search" | "releasedAt" | "rating">;
