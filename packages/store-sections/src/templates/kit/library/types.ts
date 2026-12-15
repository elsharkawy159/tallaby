import type { Localized } from "../../../core/types";
import type { LibraryCategoryId } from "../../../library/types";
import type { KitBlock, KitSection, KitSettings } from "../compose";

/**
 * One look of a kit section in the Add panel (Shopify's "section + preset",
 * ROADMAP F-146): the kit section's code plus the settings and blocks that
 * make this look. Entries of one `kit` share one composed file, so switching
 * between them is a settings change.
 */
export type LibraryEntry = {
  /** Stable, pinned in `library.test.ts`; stores keep it in `source`, so it is never renamed. */
  id: string;
  category: LibraryCategoryId;
  name: Localized;
  /** The kit section this entry is a preset of (one composed file per `kit`). */
  kit: string;
  make: () => KitSection;
  /** Preset settings: links, toggles, layout and style; a photo may be a slot (`stock:photo:0`). Copy stays the kit default. */
  settings?: KitSettings;
  blocks?: readonly KitBlock[];
  /** Words (Arabic, Egyptian everyday words and English) a seller or the AI uses for it. */
  keywords: readonly string[];
};

/** What the browser gets for the Add panel: no code. */
export type LiquidLibraryCard = {
  id: string;
  category: LibraryCategoryId;
  name: Localized;
  kit: string;
  settings: KitSettings;
  thumbnail: string;
};
