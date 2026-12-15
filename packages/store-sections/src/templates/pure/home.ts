/**
 * Pure's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a skincare shopper's journey (what is it, is it for
 * me, what do I buy first, what is in it, how do I use it):
 *   1. hero          split: the words beside a photo that fills half the screen (photo first on a phone)
 *   2. collections   the categories as round tiles in one row (it swipes on a phone)
 *   3. promises      four promises about the products, before any product
 *   4. products      the four best sellers (journey), kit grid, shelf cards
 *   5. story         what is in every bottle, photo first (photo-led break)
 *   6. products-category-carousel   the store's 4th category, priciest first, three products (library)
 *   7. steps         the four-step routine, numbered, under a wide photo (photo-led break)
 *   8. products-grid the library grid: the next four best sellers, so none of the main grid's (2 across on a tablet)
 *   9. newsletter    light, last; the columns footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  promisesBinds, stepsBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionRail } from "../kit/sections/collection-rail";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { steps } from "../kit/sections/steps";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { PURE_KEY, RADIUS } from "./theme";

const section = kitSections(PURE_KEY);
const lib = themeLib(PURE_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"));
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  // The newest products: the skincare pack's hero button says "Shop new in".
  section("hero", heroSplit(), { link: "/products?sort=newest", media_side: "end" }),
  section("collections", collectionRail(), { link: SHOP }),
  // Product promises: nothing here speaks of delivery, so no truck.
  section("promises", promises(), { icon_1: "box", icon_2: "heart", icon_3: "shield", icon_4: "chat" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "shelf" }),
  section("story", story({ mediaSide: "start" }), { link: "/about" }),
  // The store's 4th category, priciest first: in the skincare pack every category holds one of the four best sellers, and
  // its 4th is the only one whose products the library grid below does not show; priciest first, the row never opens with
  // a best seller. Three across (the row rule, `validateEdition`): every skincare pack category holds three products.
  // The platform's carousel still sizes its cards for 4 on a computer (it reads no columns), so three leave the 4th place
  // empty there; full on a tablet (3) and a phone (swipe). Reported as a platform gap (plan task 9 report).
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3, sort: "price-desc" }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("steps", steps()),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  // 2 across on a tablet (two rows of 2, never 3 + 1).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the split hero shows ONE photo on every screen, the tall crop (the wide
 *   one when a content has none): half the screen on a computer, 4:5 on a phone;
 * - the category line and the promises heading are optional (the part hides);
 * - the routine's photo is the content's banner photo (the skincare pack's
 *   marble shelf), optional: without it the steps stand alone on their band.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.image": firstOf("photos.hero.tall", "photos.hero.wide"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...productsBinds(),
  ...storyBinds(),
  ...stepsBinds(),
  "steps.image": optional("photos.banner"),
  "steps.image_alt": optional("banner.alt"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
