/**
 * Khayt's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the copy
 * lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a sewer's walk through a fabric shop (what is here,
 * which material, what just arrived, how to order a length, more new
 * fabrics, who we are, one kind in full, what is new by letter):
 *   1. hero          mosaic `collage`, unnumbered: the words, the tailor's table tall, the pinned swatch board lower (the signature)
 *   2. collections   the materials as huge serif names on ruled lines, each with its count and a round photo
 *   3. products      the four newest (journey), kit grid, the names on the photo (`overlay`), square
 *   4. steps         how to order fabric: four numbered steps (a real sequence) on lavender, under the cutting table (photo-led break)
 *   5. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   6. story         the shop, its counter's photo at the start; the photo drifts (photo-led break)
 *   7. products-category-carousel   the store's 3rd category (threads and notions), priciest first, three products (library)
 *   8. newsletter    words only between two hairlines, last; the columns footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts), except the newsletter: words only, so its
 * heading and form blur in, where the level would unmask a photo it never shows.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, stepsBinds, storyBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { steps } from "../kit/sections/steps";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { KHAYT_KEY, RADIUS } from "./theme";

const section = kitSections(KHAYT_KEY);
const lib = themeLib(KHAYT_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  // The swatch page: the words, the tall table photo, the square swatch board lower at the end. No numbers on the
  // captions: the how-to-order steps are the page's only sequence.
  section("hero", heroMosaic(), { layout: "collage", link: SHOP, numbered: false }),
  // An index of materials: very large names, each with its count and a round photo (the photo hides on a phone).
  section("collections", collectionList(), { link: SHOP, style: "big", lead: "none", show_count: true, categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts). The names sit on the photo; square, like the stage.
  section("products", productsGrid(), { card_style: "overlay", photo_ratio: "square" }),
  // How to order fabric: the content's four steps on the lavender band, under the cutting table.
  section("steps", steps()),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  // 2 across on a tablet (two rows of 2, never 3 + 1).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت حديثًا.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("story", story({ mediaSide: "start" }), { link: "/about", media_side: "start", layout: "split", ratio: "portrait", button_style: "link" }),
  // The store's 3rd category, priciest first, three across (every category holds three products; the row rule). The
  // platform's carousel still sizes for 4 on a computer (kit README, known gap).
  lib("products-category-carousel", { lists: [{ offset: 2 }, { categoryIndex: 3, limit: 3, sort: "price-desc" }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", tone: "page", frame: "ruled", motion_entrance: "blur" }),
];

/** Generic shop words this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the collage's main photo is the tall hero photo (both 4:5) with the
 *   hero's alt, its eyebrow optional; its second photo is the theme's own
 *   swatch board (`photos.custom.swatches`, square like the collage's second
 *   place), else the wide hero photo, with its alt optional;
 * - the category line is optional;
 * - the how-to-order band is the kit's `features` (`stepsBinds`); its photo is
 *   the banner's, optional;
 * - the story's eyebrow is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.tall",
  "hero.image_alt": "hero.alt",
  "hero.tile.0.image": optional(firstOf("photos.custom.swatches", "photos.hero.wide")),
  "hero.tile.0.image_alt": optional("custom.swatches-alt"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...stepsBinds(),
  "steps.image": optional("photos.banner"),
  "steps.image_alt": optional("banner.alt"),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
