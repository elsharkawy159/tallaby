/**
 * Riwaq's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the copy
 * lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a modest-wear shopper's walk (what is new on the rail,
 * which kind of garment, the newest pieces, which cloth, more new pieces, one
 * photo moment, one kind in full, news by letter):
 *   1. hero          slideshow `panel`: three slides (the rail, folded isdals,
 *                    embroidery), the words on the sand panel at the start side
 *   2. collections   the kinds as a catalogue index: huge names, the first kind as a big tile beside the list
 *   3. products      the four newest (journey), kit grid, the names centred under square folded flat-lays (centred card)
 *   4. swatches      THE CLOTH BOARD, the signature (sections/swatches.ts): crepe, cotton, linen and satin cut with
 *                    pinked edges and pinned to the sand board, each opening its category
 *   5. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   6. banner        the alcove with lattice light, the words on a card over its corner (photo-led break)
 *   7. products-category-carousel   the store's 4th category (sets), three across (library)
 *   8. newsletter    a strip on the smoke brand colour, last; the rail footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts). No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { headerSection } from "../kit/sections/header";
import { heroSlideshow } from "../kit/sections/hero-slideshow";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { railFooter } from "./sections/rail";
import { SWATCHES, swatches } from "./sections/swatches";
import { RADIUS, RIWAQ_KEY } from "./theme";

const section = kitSections(RIWAQ_KEY);
const lib = themeLib(RIWAQ_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
/** The theme's own footer: a polished clothes rail over the ink colour (`sections/rail.ts`). */
export const FOOTER = railFooter();

export const HOME: readonly ThemeSection[] = [
  // Three slides, each the words on the sand panel at the start side, the photo filling the rest; most of the first screen.
  section("hero", heroSlideshow(), { style: "panel", height: "screen", controls: "bar", interval: 7 }),
  // The kinds as a catalogue index: very large names with their own product count, the first kind as a big tile.
  section("collections", collectionList(), { link: SHOP, style: "big", lead: "tile", tone: "page", show_count: true, categories: { source: "all", limit: 6 } }),
  // Its items and link follow the journey (`primary` in index.ts). The names sit centred under square folded flat-lays on the chalk stage.
  section("products", productsGrid(), { card_style: "centered", photo_ratio: "square" }),
  // The signature: its swatches' categories are the store's first four (the section's default list); the copy from the content.
  // Each swatch wipes up in turn (the `reveal` entrance), like cloth pinned to the board one by one.
  section("swatches", swatches(), { tone: "shelf", edge: "pinked", motion_entrance: "reveal" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("قطع أخرى وصلت حديثًا", "More new pieces"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "overlap", tone: "page", button_style: "outline" }),
  // The store's 4th category (sets in the demo), three across: none of them is in either grid (the row rule). Never past
  // the 4th: a store with fewer categories would get an empty row.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "brand" }),
];

/** Generic shop words this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/**
 * One slide: its copy group, its photo slot and the link its button goes to
 * (`nav.N.href`, optional; the header does not draw these links). The first
 * slide needs its photo, alt and title, and takes the tall phone crop; the
 * other two are optional whole.
 */
const slide = (i: number, copy: string, photo: string, need: (slot: string) => string): Bind => ({
  [`hero.slide.${i}.image`]: need(photo),
  [`hero.slide.${i}.image_alt`]: need(`${copy}.alt`),
  [`hero.slide.${i}.eyebrow`]: optional(`${copy}.eyebrow`),
  [`hero.slide.${i}.heading`]: need(`${copy}.title`),
  [`hero.slide.${i}.line`]: optional(`${copy}.line`),
  [`hero.slide.${i}.button`]: optional(`${copy}.cta`),
  [`hero.slide.${i}.link`]: optional(`nav.${i}.href`),
});

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the slideshow is the hero (photo `photos.hero.wide`, phone crop
 *   `photos.hero.tall`), then the two kit slides (`slides.N`,
 *   `photos.slides.N`), optional; each button goes to the `nav` link of its place;
 * - the category line is optional;
 * - the cloth board is the kit's `features` group: its eyebrow, title and
 *   line, its four items as the four swatches' names and notes (optional, so a
 *   swatch a pack lacks hides) and the four features photos as the fabric
 *   close-ups (a pack without them gets its categories' own photos); the word
 *   before each category name is the theme's own `custom` slot;
 * - the banner's eyebrow is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...slide(0, "hero", "photos.hero.wide", (slot) => slot),
  "hero.slide.0.image_tall": "photos.hero.tall",
  ...slide(1, "slides.0", "photos.slides.0", optional),
  ...slide(2, "slides.1", "photos.slides.1", optional),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "swatches.eyebrow": optional("features.eyebrow"),
  "swatches.heading": "features.title",
  "swatches.line": optional("features.line"),
  ...Object.fromEntries(
    range(Math.min(SWATCHES, KIT_COUNTS.features)).flatMap((i) => [
      [`swatches.swatch_${i + 1}_name`, optional(`features.items.${i}.title`)],
      [`swatches.swatch_${i + 1}_note`, optional(`features.items.${i}.line`)],
      [`swatches.swatch_${i + 1}_image`, optional(`photos.features.${i}`)],
    ]),
  ),
  "swatches.cta": optional("custom.swatch-cta"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
