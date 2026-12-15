/**
 * Beity's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a kitchen shopper's journey (which department, what
 * is new, what sets the range apart, what else for the table):
 *   1. hero          a slideshow of three wide banners (the hero and the two slides), words on a light panel, arrows at the sides
 *   2. collections   the departments on square captioned cards
 *   3. products      the four newest pieces (journey: newest), kit grid, framed cards, category chips over them
 *   4. kinds         what sets the range apart, four icon cards on the shelf
 *   5. products-category-carousel   the store's 1st category (library)
 *   6. story         the kitchen story beside its photo (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    a one-line sign-up on the terracotta band, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, promisesBinds, storyBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSlideshow } from "../kit/sections/hero-slideshow";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { BEITY_KEY, RADIUS } from "./theme";

const section = kitSections(BEITY_KEY);
const lib = themeLib(BEITY_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSlideshow(), { style: "panel", height: "banner", controls: "sides" }),
  section("collections", collectionGrid({ columns: 4, label: "card" }), { link: SHOP, shape: "square" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "framed", links: "categories", links_style: "chips" }),
  section("kinds", features(), { layout: "cards", marker: "icon", icon_style: "circle", tone: "shelf", align: "center" }),
  // The store's 1st category (tableware, in the demo: four pieces, one full row).
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "split", media_side: "end" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من الجديد", "More new in"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت حديثًا.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  // Product promises: nothing in them speaks of delivery, so no truck.
  section("promises", promises(), { icon_1: "shield", icon_2: "heart", icon_3: "box", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "brand" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const PLACES = [0, 1, 2, 3];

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
 * - the slideshow is the hero, then the content's two slides (optional);
 * - the category line is optional;
 * - the kinds are the kit's four features, their eyebrow and line optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...slide(0, "hero", "photos.hero.wide", (slot) => slot),
  ...slide(1, "slides.0", "photos.slides.0", optional),
  ...slide(2, "slides.1", "photos.slides.1", optional),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "kinds.eyebrow": optional("features.eyebrow"),
  "kinds.heading": "features.title",
  "kinds.line": optional("features.line"),
  ...Object.fromEntries(PLACES.flatMap((i) => [[`kinds.feature.${i}.title`, `features.items.${i}.title`], [`kinds.feature.${i}.line`, `features.items.${i}.line`]])),
  ...storyBinds(),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
