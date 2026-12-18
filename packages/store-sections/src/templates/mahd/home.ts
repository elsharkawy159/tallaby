/**
 * Mahd's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the copy
 * lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a parent's walk from a phone (what this shop has,
 * which kind, what just arrived, what a newborn needs first, the swaddles,
 * the little clothes on the rail, more new pieces, news by email):
 *   1. hero          split on the oat panel, the photo on a linen stage with a heather moon behind its corner: tiny
 *                    clothes folded on a wooden dresser; the words first on a phone; they fade as the page scrolls on
 *   2. collections   the six kinds in ringed circles, names under them, centred; a swipe on a phone
 *   3. products      the four newest (journey), kit grid, shelf cards: the garment whole on the 4:5 linen stage in an oat panel
 *   4. list          THE FIRST LIST, the signature (sections/first-list.ts): a paper card clipped by a birch peg over a
 *                    photo of muslins in a basket, each row a kind that opens its category (photo-led break); its
 *                    heading rises word by word, its rows enter in turn
 *   5. products-category-carousel   the store's 4th category (swaddles and muslins), three across (library)
 *   6. banner        tiny clothes on small wooden hangers on a peg rail, a card over the wide photo (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   8. newsletter    a letter on the oat card, last; the peg-rail footer closes the page
 * No promises section: the FAQ answers the practical questions, and the page stays short on a phone.
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts). No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { firstList, LIST_ROWS } from "./sections/first-list";
import { pegFooter } from "./sections/footer";
import { MAHD_KEY, RADIUS } from "./theme";

const section = kitSections(MAHD_KEY);
const lib = themeLib(MAHD_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("minimal"), { show_wishlist: true });
/** The theme's own footer: a birch peg rail across its top, everything centred under it on the oat colour (`sections/footer.ts`). */
export const FOOTER = pegFooter();

export const HOME: readonly ThemeSection[] = [
  // The words on the oat panel, the dresser on a linen stage at the end, a heather moon behind its corner. The words are
  // on screen at load (no entrance) and fade as the hero leaves.
  section("hero", heroSplit({ mediaSide: "end" }), {
    link: SHOP, media_side: "end", frame: "panel", tone: "shelf", image_shape: "stage", accent_shape: true, motion_scroll: "fade-exit",
  }),
  // The six kinds in ringed circles, names under them: one centred row on a computer, a swipe on a phone.
  section("collections", collectionGrid({ columns: 6 }), {
    link: SHOP, layout: "grid-rail", columns: 6, shape: "ring", label: "below", align: "center", show_count: false, categories: { source: "all", limit: 6 },
  }),
  // Its items and link follow the journey (`primary` in index.ts). The garment whole on the linen stage inside an oat panel.
  section("products", productsGrid(), { card_style: "shelf", photo_ratio: "stage", wishlist: true, align: "center" }),
  // The signature: row N opens the store's Nth category (the section's default list: kept on apply); the copy and the
  // photo from the content.
  section("list", firstList(), { tone: "shelf", media_side: "start", link: SHOP, motion_entrance: "words", motion_scroll: "parallax" }),
  // The store's 4th category (swaddles and muslins in the demo), three across: none of them is in either grid (the row
  // rule). Never past the 4th: a store with fewer categories would get an empty row.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  // Tiny clothes on a peg rail, a card over the wide photo.
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "overlap", tone: "page", button_style: "outline" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("قطع أخرى وصلت حديثًا", "More new pieces"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "shelf", frame: "card" }),
];

/** Generic shop words this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (count: number) => Array.from({ length: count }, (_, i) => i);
/** The rows a pack's `features` fill; the last two are the theme's own `custom` slots. */
const FEATURE_ROWS = Math.min(LIST_ROWS, KIT_COUNTS.features);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the split hero takes the wide photo and, on a phone, the tall one;
 * - the category line is optional;
 * - the first list is the kit's `features` group: its eyebrow, title and line,
 *   its four items as the first four rows (title and line as the row's name and
 *   small line); rows five and six, the word before each category name, the
 *   photo and its description are the theme's own `custom` slots. All optional
 *   but the title: a pack without them shows its categories' names as the rows
 *   (the section's fallback), with no photo;
 * - the banner's eyebrow is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "list.eyebrow": optional("features.eyebrow"),
  "list.heading": "features.title",
  "list.line": optional("features.line"),
  ...Object.fromEntries(
    range(FEATURE_ROWS).flatMap((i) => [
      [`list.item_${i + 1}_title`, optional(`features.items.${i}.title`)],
      [`list.item_${i + 1}_note`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...Object.fromEntries(
    range(LIST_ROWS - FEATURE_ROWS).flatMap((i) => [
      [`list.item_${FEATURE_ROWS + i + 1}_title`, optional(`custom.list-${FEATURE_ROWS + i + 1}-title`)],
      [`list.item_${FEATURE_ROWS + i + 1}_note`, optional(`custom.list-${FEATURE_ROWS + i + 1}-note`)],
    ]),
  ),
  "list.cta": optional("custom.list-cta"),
  "list.button": optional("custom.list-button"),
  "list.image": optional("photos.custom.list"),
  "list.image_alt": optional("custom.list-alt"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
