/**
 * Souq's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, a weekly shop (which aisle, what people buy, one
 * aisle in full, more to add):
 *   1. hero          slideshow `overlay`: three aisle banners, the words over each photo
 *   2. collections   the aisles as square tiles, the name on a card (4 across, 2 on a phone)
 *   3. products      the four most ordered (journey: best sellers), kit grid, shelf cards, the aisles as chips over them
 *   4. banner        the banner photo beside its words on the leaf green (photo-led break)
 *   5. products-category-carousel   the store's 1st category, three across (library)
 *   6. promises      four promises
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a split sign-up band on the brand colour, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, promisesBinds,
  type Bind,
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
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, SOUQ_KEY } from "./theme";

const section = kitSections(SOUQ_KEY);
const lib = themeLib(SOUQ_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_categories: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSlideshow(), { style: "overlay", height: "banner", controls: "bar" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "square", label: "card" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "shelf", links: "categories", links_style: "chips" }),
  section("banner", story({ mediaSide: "start" }), { link: SHOP, layout: "two-tone", tone: "brand", media_side: "start" }),
  // The store's 1st aisle, three across (a pack category holds at least three).
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  // Product promises, so no truck: nothing here speaks of delivery.
  section("promises", promises(), { icon_1: "box", icon_2: "heart", icon_3: "shield", icon_4: "chat" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("أضف إلى سلتك", "Add to your basket"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "brand" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * One slide: its copy group and photo slot (the first required, the two kit
 * slides optional); its button goes to the header link of its place
 * (`nav.N.href`) and hides without one.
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
 *   slides (`slides.N`, `photos.slides.N`), optional;
 * - the category line, the main grid's line and the promises title are optional;
 * - the banner's eyebrow and button are optional.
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
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.button": optional("banner.cta"),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
