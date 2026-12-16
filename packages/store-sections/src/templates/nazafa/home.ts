/**
 * Nazafa's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, lists, the form kind): the copy lives
 * in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a restocking shopper's journey (which room, which
 * aisle, what is new, the usual things in one tap, one aisle in full, who we
 * are, more, what to expect, keep in touch):
 *   1. hero          the slideshow, room by room (laundry, kitchen, floors), the words on the mint panel (the signature)
 *   2. collections   the categories as four square tiles, the name on a card under each photo
 *   3. products      the four newest (journey: newest), kit grid, centred cards under the store's category pills,
 *                    a wishlist heart on each and no cart buttons: the restock list below holds the home's one set of four
 *   4. restock       the four best sellers as slim rows, each with its cart button, beside the shelf photo
 *                    (`productsShowcase`, photo panel at the end): quick to reorder, and a photo-led break
 *   5. products-category-carousel   the store's 3rd category, priciest first, three products (library)
 *   6. story         the shop, half mint and half photo (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the restock list's (2 across on a tablet)
 *   8. promises      three plain lines about the catalogue
 *   9. newsletter    a light mint card, last; the one-line footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts), except the slideshow's words fading on exit,
 * the tiles and the restock rows rising in turn, and the newsletter's blur (below).
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSlideshow } from "../kit/sections/hero-slideshow";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { productsShowcase } from "../kit/sections/products-showcase";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { NAZAFA_KEY, RADIUS } from "./theme";

const section = kitSections(NAZAFA_KEY);
const lib = themeLib(NAZAFA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  // Room by room: three wide photos, the words on the mint panel at the start, the controls along the foot, round buttons.
  // On screen at load (no entrance); the words fade as the hero leaves (the level allows hero copy fading on exit).
  section("hero", heroSlideshow(), { style: "panel", height: "screen", controls: "bar", button_shape: "pill", motion_scroll: "fade-exit" }),
  // The tiles rise in turn: the level would blur them (their photos carry no photo mark).
  section("collections", collectionGrid({ columns: 4, label: "card", shape: "square" }), { link: SHOP, align: "center", motion_entrance: "rise" }),
  // Its items and link follow the journey (`primary` in index.ts). No cart buttons: the restock list holds the home's
  // one set of four "Add to cart" buttons (kit README, "What a theme must declare"). A heart on each card
  // keeps the usual things at hand.
  section("products", productsGrid(), { card_style: "centered", align: "center", links: "categories", links_style: "pills", actions: "hide", wishlist: true }),
  // The best sellers as slim rows with their cart buttons, beside the shelf photo: the usual things, one tap each.
  section("restock", productsShowcase(), {
    link: "/products?sort=popularity",
    panel: "photo",
    panel_side: "end",
    panel_width: "half",
    list_style: "rows",
    columns: 1,
    items: { source: "best-sellers", limit: 4 },
    motion_entrance: "rise",
  }),
  // The store's 3rd category, priciest first. In the demo it holds none of the main grid's or the library grid's
  // products. Three across (the row rule): every demo category holds three products. The platform's carousel still sizes
  // its cards for 4 on a computer (kit README, "What else a theme must know").
  lib("products-category-carousel", { lists: [{ offset: 2 }, { categoryIndex: 3, limit: 3, sort: "price-desc" }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "two-tone", media_side: "end", tone: "shelf", button_style: "outline" }),
  // The next four best sellers: never one of the restock list's four, for any store. Its generic labels say so
  // (`NEUTRAL`). 2 across on a tablet (two rows of 2, never 3 + 1).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  // Three promises about the catalogue (the 4th place is optional). Icons only: no truck, shield or refresh, which would
  // read as delivery, warranty or exchange promises the seller may not make.
  section("promises", promises(), { icon_1: "box", icon_2: "heart", icon_3: "chat" }),
  // Words only (no photo bound): its heading and form blur in, where the level would unmask a photo it never shows.
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", tone: "tint", frame: "card", motion_entrance: "blur" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/** One slide: its photo and copy; the first (the hero) required, the others optional. Its link is the content's matching nav link. */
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
 * - the slideshow is the hero, then the content's two slides (optional), each linked to the matching nav link;
 * - the category line is optional;
 * - the restock list is the kit's banner: its title, an optional eyebrow, line and button, the shelf photo;
 * - the promises are the kit's trust lines, with no heading, the 4th place optional;
 * - the About photo is the content's own (`photos.about`), else the story's.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...slide(0, "hero", "photos.hero.wide", (slot) => slot),
  ...slide(1, "slides.0", "photos.slides.0", optional),
  ...slide(2, "slides.1", "photos.slides.1", optional),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "restock.eyebrow": optional("banner.eyebrow"),
  "restock.heading": "banner.title",
  "restock.line": optional("banner.line"),
  "restock.button": optional("banner.cta"),
  "restock.image": "photos.banner",
  "restock.image_alt": "banner.alt",
  ...storyBinds(),
  ...Object.fromEntries([0, 1, 2].flatMap((i) => [[`promises.title_${i + 1}`, `trust.${i}.title`], [`promises.line_${i + 1}`, `trust.${i}.line`]])),
  "promises.title_4": optional("trust.3.title"),
  "promises.line_4": optional("trust.3.line"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
