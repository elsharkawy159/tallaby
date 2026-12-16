/**
 * Haffa's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, lists, the cuts' drawings, the form
 * kind): the copy lives in `CONTENT` (demo.ts) and reaches a section through
 * `BIND`; the cut names, which name no store, are written here (`NEUTRAL`).
 *
 * Home, nine sections, a jeans shopper's walk from a phone (what is here and
 * one pair to start with, which cut, what is new, which cut is which, the wall
 * of washes, one cut, the cutting table, what people choose, keep in touch):
 *   1. hero          a bento: the words on the bleached cell, the tall stack of folded jeans, the featured pair and a
 *                    green cell naming the cuts (on a phone they stack: words, photo, then the two cells)
 *   2. collections   four square tiles, the names on the photos; a swipe row on a phone
 *   3. products      the newest four, kit grid, framed cards with square frames on the page
 *   4. cuts          THE CUT CHART (bespoke `sections/cut-chart.ts`, the signature): slim, straight, wide and cargo
 *                    drawn flat on one baseline, each with its name, a line and the dearest pair of its category
 *   5. banner        the denim wall: the words on a green panel, the photo rising out of it (photo-led break)
 *   6. products-category-carousel   the store's 4th category, three pairs (library; every home has a
 *                    products-by-category carousel, home-essentials.test.ts)
 *   7. story         the cutting table with the selvedge roll, the About page's photo (photo-led break)
 *   8. products-grid the library grid: the four most ordered, none of the main grid's or the chart's
 *   9. newsletter    a paper card over a photo of turned-up hems, last; the selvedge footer closes the page
 * The demo's twelve pairs all show in the main grid, the chart and the library grid, so the category row repeats
 * them in the demo; a real store has more. No promises section: the FAQ answers the practical questions.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds,
  type Bind,
} from "../kit/bind";
import { kitSections, type KitBlock } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { cutChart } from "./sections/cut-chart";
import { selvedgeFooter } from "./sections/footer";
import { HAFFA_KEY, RADIUS } from "./theme";

const section = kitSections(HAFFA_KEY);
const lib = themeLib(HAFFA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
/** The theme's own footer: the selvedge band over the raw indigo (`sections/footer.ts`). */
export const FOOTER = selvedgeFooter();

/**
 * The chart's cuts, one per demo category in its order, each with its drawing and the dearest pair of its category
 * (the dearest, not the newest, so a fresh store's chart never repeats the main grid's newest four; the seller picks
 * the exact pair in the editor). The names and lines describe a shape, never a store, so they stay with every pack
 * (`NEUTRAL`). Every name opens the shop until the seller points it at a category.
 */
export const CUTS: readonly { shape: string; name: { ar: string; en: string }; line: { ar: string; en: string } }[] = [
  { shape: "slim", name: L("ضيّق", "Slim"), line: L("يضيق تدريجيًا حتى الأسفل", "Narrows down to the hem") },
  { shape: "straight", name: L("مستقيم", "Straight"), line: L("بعرض واحد حتى الأسفل", "One width down to the hem") },
  { shape: "wide", name: L("واسع", "Wide"), line: L("يتسع حتى الأسفل", "Widens down to the hem") },
  { shape: "cargo", name: L("كارجو", "Cargo"), line: L("قصّة مريحة بجيوب جانبية", "A roomy cut with side pockets") },
];

const cutBlocks: readonly KitBlock[] = CUTS.map(({ shape, name, line }, i) => ({
  type: "cut",
  settings: { shape, name, line, product: { source: "category", category_index: i + 1, limit: 1, sort: "price-desc" } },
}));

/**
 * Motion: the theme's level is `refined` (index.ts; `MOTION_LEVEL_RULES` sets every kit body section this file leaves
 * alone: the hero is on screen at load, the banner and the newsletter unmask, the rest blurs in). The chart sets its
 * own: its drawings rise one after another, as if stood up on the line.
 */
export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "bento", link: SHOP, numbered: false, product: { source: "featured", limit: 1 } }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "grid-rail", shape: "square", label: "on", align: "start", categories: { source: "all", limit: 4 } }),
  // Its items and link follow the journey (`primary` in index.ts): the newest four, framed cards with square frames.
  section("products", productsGrid(), { card_style: "framed", photo_ratio: "square", tone: "page", align: "start", all_position: "foot" }),
  section("cuts", cutChart(), { link: SHOP, tone: "shelf", motion_entrance: "rise" }, cutBlocks),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "inset", media_side: "end", tone: "brand", button_style: "outline" }),
  // The store's 4th category, three across (the row rule: every demo category holds three products).
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "split", media_side: "start", tone: "shelf", button_style: "link" }),
  // The four most ordered: never one of the main grid's newest four or the chart's four in the demo. Its generic
  // labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", limit: 4 }],
    text: { "وصل حديثًا": L("الأكثر طلبًا", "Most ordered"), "أحدث المنتجات في المتجر.": L("القطع التي يختارها العملاء أكثر.", "The pieces customers choose most.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "banner", tone: "page" }),
];

/** Words this theme writes itself that name no store, so they stay with every pack: shop labels and the cut names. */
export const NEUTRAL: readonly string[] = [
  "products-grid.text.وصل حديثًا",
  "products-grid.text.أحدث المنتجات في المتجر.",
  ...CUTS.flatMap((_, i) => [`cuts.cut.${i}.name`, `cuts.cut.${i}.line`]),
];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero draws one photo (no phone crop), its eyebrow is the content's when it has one, and its green cell is
 *   `custom.hero-note` and `custom.hero-note-line` (optional: without them the cell hides);
 * - the category line is optional; the chart is not bound: its heading is its own kit default ("Choose your cut"),
 *   which names no store;
 * - the denim wall is the kit's banner (a `story`), its eyebrow optional; the home's story is the About copy and
 *   photo (`story.*`, `photos.story`), its eyebrow optional;
 * - the newsletter's photo and its description are `photos.custom.newsletter` and `custom.newsletter-alt`.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.note_value": optional("custom.hero-note"),
  "hero.note_line": optional("custom.hero-note-line"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  ...newsletterBinds(),
  "newsletter.image": optional("photos.custom.newsletter"),
  "newsletter.image_alt": optional("custom.newsletter-alt"),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
