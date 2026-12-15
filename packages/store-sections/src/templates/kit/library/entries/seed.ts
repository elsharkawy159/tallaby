/**
 * The first library entries: the kit's existing body sections, one entry per
 * build-time variant (ROADMAP F-146a). Each variant is its own `kit` id until
 * its category's task (F-146f) turns the option into a runtime `select`
 * setting and moves the entries to `entries/<category>.ts`. Header, footer and
 * the about, contact and FAQ pages are not entries. The hero entries moved to
 * `hero.ts` (F-146f).
 *
 * Copy is the kit sections' own defaults; presets set links only (a hero or
 * "view all" button needs a link to show). No preset has a photo yet: every
 * kit section draws well without one, and category tasks add photo slots.
 */
import { bi } from "../../snippets/i18n";
import { collectionGrid } from "../../sections/collection-grid";
import { collectionRail } from "../../sections/collection-rail";
import { newsletter } from "../../sections/newsletter";
import { productsGrid } from "../../sections/products-grid";
import { productsRail } from "../../sections/products-rail";
import { promises } from "../../sections/promises";
import { steps } from "../../sections/steps";
import { story } from "../../sections/story";
import type { CardStyle } from "../../snippets/product-card";
import { KIT_KEYWORDS, type KitKeywordsId } from "../keywords";
import type { LibraryEntry } from "../types";

/** The kit section's search words (`../keywords`), shared with the editor agent so the AI and the Add panel search alike. */
const keywords = (catalogId: KitKeywordsId): readonly string[] => KIT_KEYWORDS[catalogId];

const ALL_PRODUCTS = { link: "/products" };

const CARD_NAMES: Record<CardStyle, { ar: string; en: string }> = {
  plain: bi("بطاقات بسيطة", "plain cards"),
  framed: bi("بطاقات بإطار", "framed cards"),
  overlay: bi("الكلام فوق الصورة", "text on the photo"),
  shelf: bi("بطاقات على رف", "shelf cards"),
};
const CARD_STYLES = Object.keys(CARD_NAMES) as CardStyle[];

export const SEED_ENTRIES: readonly LibraryEntry[] = [
  // Categories
  ...([3, 4] as const).flatMap((columns) =>
    (["below", "on"] as const).map((label): LibraryEntry => {
      const id = `collection-grid-${columns}${label === "on" ? "-label-on" : ""}`;
      return {
        id, category: "categories", kit: id,
        name: bi(
          `التصنيفات: ${columns === 3 ? "3" : "4"} في الصف، الاسم ${label === "on" ? "على الصورة" : "تحت الصورة"}`,
          `Categories: ${columns} across, name ${label === "on" ? "on the photo" : "under the photo"}`,
        ),
        make: () => collectionGrid({ columns, label }), settings: ALL_PRODUCTS, keywords: keywords("collection-grid"),
      };
    }),
  ),
  {
    id: "collection-rail", category: "categories", kit: "collection-rail",
    name: bi("التصنيفات في دوائر", "Categories in circles"),
    make: () => collectionRail(), settings: ALL_PRODUCTS, keywords: keywords("collection-rail"),
  },
  // Products
  ...CARD_STYLES.map((style): LibraryEntry => ({
    id: `products-grid-${style}`, category: "products", kit: `products-grid-${style}`,
    name: bi(`شبكة منتجات، ${CARD_NAMES[style].ar}`, `Product grid, ${CARD_NAMES[style].en}`),
    make: () => productsGrid({ cardStyle: style }), settings: ALL_PRODUCTS, keywords: keywords("products-grid"),
  })),
  ...CARD_STYLES.map((style): LibraryEntry => ({
    id: `products-rail-${style}`, category: "products", kit: `products-rail-${style}`,
    name: bi(`شريط منتجات، ${CARD_NAMES[style].ar}`, `Product rail, ${CARD_NAMES[style].en}`),
    make: () => productsRail({ cardStyle: style }), settings: ALL_PRODUCTS, keywords: keywords("products-rail"),
  })),
  // Image with text
  {
    id: "story-media-start", category: "image-text", kit: "story-media-start",
    name: bi("صورة وكلام، الصورة في البداية", "Photo and text, photo first"),
    make: () => story({ mediaSide: "start" }), keywords: keywords("story"),
  },
  {
    id: "story-media-end", category: "image-text", kit: "story-media-end",
    name: bi("صورة وكلام، الصورة في النهاية", "Photo and text, photo last"),
    make: () => story({ mediaSide: "end" }), keywords: keywords("story"),
  },
  // Features
  {
    id: "promises", category: "features", kit: "promises",
    name: bi("مميزات بأيقونات", "Promises with icons"),
    make: () => promises(), keywords: keywords("promises"),
  },
  {
    id: "steps", category: "features", kit: "steps",
    name: bi("خطوات مرقمة", "Numbered steps"),
    make: () => steps(), keywords: keywords("steps"),
  },
  // Newsletter (the seller picks the form; with none set the section hides)
  {
    id: "newsletter", category: "newsletter", kit: "newsletter",
    name: bi("النشرة البريدية", "Newsletter"),
    make: () => newsletter(), keywords: keywords("newsletter"),
  },
];
