/**
 * Sizzle's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, a hungry shopper's journey (what is on the menu,
 * which kind, what people order, how it is made, one kind in full):
 *   1. hero          editorial `inline`: the menu in huge type, two capsule photos in the line, the kinds as chips
 *   2. collections   the kinds as a bento of photo tiles, the name on each photo
 *   3. products      the four most ordered (journey: best sellers), kit grid, square cards on the cream band
 *   4. kitchen       how each kind is made, three photo columns (photo-led break)
 *   5. products-category-carousel   the store's 1st category, three across (library)
 *   6. questions     the FAQ's own questions, two columns
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a sign-up banner on the brand red, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faq } from "../kit/sections/faq";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroEditorial } from "../kit/sections/hero-editorial";
import { imageRows } from "../kit/sections/image-rows";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, SIZZLE_KEY } from "./theme";

const section = kitSections(SIZZLE_KEY);
const lib = themeLib(SIZZLE_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "inline", tone: "page" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "bento", label: "on" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "framed", photo_ratio: "square", tone: "shelf" }),
  section("kitchen", imageRows(), { layout: "columns", marker: "none", ratio: "square" }),
  // The store's 1st kind, three across (a pack category holds at least three).
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("questions", faq(), { layout: "columns" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("أضف إلى طلبك", "Add to your order"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "banner", tone: "brand" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const PLACES = [0, 1, 2, 3];
const COLUMNS = [0, 1, 2];

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the headline runs on through `custom.hero-mid` and `custom.hero-end`
 *   (the last part in the brand colour), its second capsule photo is the
 *   first slide's photo, and its chips are the header links (`nav`); all
 *   optional, so a pack without them shows its title alone;
 * - the category line and the main grid's line are optional;
 * - the kitchen is the kit's `features`: a title, then three items of a
 *   photo, a title and a line, everything but the title optional;
 * - the home questions are the FAQ's own (`faq.line`, `faq.items`), as on the FAQ page.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading_mid": optional("custom.hero-mid"),
  "hero.heading_end": optional("custom.hero-end"),
  "hero.image_2": optional("photos.slides.0"),
  ...Object.fromEntries(PLACES.flatMap((i) => [[`hero.chip.${i}.label`, optional(`nav.${i}.label`)], [`hero.chip.${i}.link`, optional(`nav.${i}.href`)]])),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "kitchen.eyebrow": optional("features.eyebrow"),
  "kitchen.heading": "features.title",
  "kitchen.line": optional("features.line"),
  ...Object.fromEntries(
    COLUMNS.flatMap((i) => [
      [`kitchen.item.${i}.image`, optional(`photos.features.${i}`)],
      [`kitchen.item.${i}.image_alt`, optional(`features.items.${i}.alt`)],
      [`kitchen.item.${i}.title`, optional(`features.items.${i}.title`)],
      [`kitchen.item.${i}.text`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...faqBinds("questions"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
