/**
 * Wasla's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, an accessories buyer's journey (what is new, which
 * kind, what to check, what goes with it):
 *   1. hero          slideshow `panel`: three slides, the words on a light fade beside each photo
 *   2. collections   the kinds as grey circles with their counts, a swipe row on a phone
 *   3. products      the four newest (journey), kit grid, plain cards, the categories as pills over them
 *   4. details       three plain columns: what each product page says
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. gallery       four still lifes in a mosaic (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    a split sign-up band on the grey shelf, last; the dark brand footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, promisesBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionRail } from "../kit/sections/collection-rail";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { galleryGrid } from "../kit/sections/gallery-grid";
import { headerSection } from "../kit/sections/header";
import { heroSlideshow } from "../kit/sections/hero-slideshow";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, WASLA_KEY } from "./theme";

const section = kitSections(WASLA_KEY);
const lib = themeLib(WASLA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSlideshow(), { style: "panel", height: "banner", controls: "sides" }),
  section("collections", collectionRail(), { link: SHOP, shape: "circle", align: "center", show_count: true }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", links: "categories", links_style: "pills", align: "center" }),
  section("details", features(), { layout: "columns", columns: 3, marker: "none", align: "center", rules: true }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("gallery", galleryGrid(), { layout: "mosaic", corners: "square", gap: "tight", network: "none" }),
  // The next four newest: never one of the main grid's four while it shows the newest. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من الجديد", "More new in"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت حديثًا.", "More products that just arrived.") },
  }),
  // Product promises, so no truck: nothing here speaks of delivery.
  section("promises", promises(), { icon_1: "box", icon_2: "shield", icon_3: "heart", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "shelf" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * One slide: its copy group, its photo slot and the header link its button
 * goes to (`nav.N.href`, optional). The first slide needs its photo, alt and
 * title; the other two are optional whole.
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
 * - the slideshow is the hero (photo `photos.hero.wide`), then the two kit
 *   slides (`slides.N`, `photos.slides.N`), optional; each button goes to the
 *   header link of its place (`nav.N.href`), and hides without one;
 * - the category line and the main grid's line are optional;
 * - the details are the kit's `features` (a title, then three items);
 * - the mosaic is the kit's photo wall (`photos.lookbook`), under its line;
 * - the promises title is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...slide(0, "hero", "photos.hero.wide", (slot) => slot),
  ...slide(1, "slides.0", "photos.slides.0", optional),
  ...slide(2, "slides.1", "photos.slides.1", optional),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "details.eyebrow": optional("features.eyebrow"),
  "details.heading": "features.title",
  "details.line": optional("features.line"),
  ...Object.fromEntries(
    range(3).flatMap((i) => [
      [`details.feature.${i}.title`, optional(`features.items.${i}.title`)],
      [`details.feature.${i}.line`, optional(`features.items.${i}.line`)],
    ]),
  ),
  "gallery.heading": optional("lookbook.line"),
  ...Object.fromEntries(range(Math.min(4, KIT_COUNTS.lookbook)).map((i) => [`gallery.photo.${i}.image`, optional(`photos.lookbook.${i}`)])),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
