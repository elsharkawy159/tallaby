/**
 * Saa's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a watch buyer's journey (one model to start, which
 * kind, what people wear, why here, how to pay):
 *   1. hero          mosaic `bento`: the words, a tall photo, the store's featured product and a rose note, as rounded tiles
 *   2. collections   the categories as photo tiles with their names on paper tags, a bento of four
 *   3. products      the four most ordered (journey: best sellers), kit grid, shelf cards, centred
 *   4. why           why the shop is easy to buy from: the four promises, checked, on the rose band
 *   5. products-category-carousel   the store's 1st category, two across (library)
 *   6. pay           the ways the store's checkout takes payment (the store's own methods; nothing without them)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. story         one wide photo of a watch at work, the shop's story (photo-led break)
 *   9. newsletter    a split sign-up band, last
 * The hero's product tile links to its page and carries no cart button: the
 * home's one buying grid is the main one (`testLiquidTemplate`). No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { paymentMethods } from "../kit/sections/payment-methods";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, SAA_KEY } from "./theme";

const section = kitSections(SAA_KEY);
const lib = themeLib(SAA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  // The words, a tall photo, the store's featured product (a link, no cart button) and a note, as tiles.
  section("hero", heroMosaic(), { layout: "bento", link: SHOP }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "bento", label: "on" }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "shelf", align: "center" }),
  section("why", features(), { layout: "band", marker: "check", tone: "brand", align: "center" }),
  // The store's 1st category, two across (the demo's watches category holds two).
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 2 }], nodes: { "منتجات القسم": { style: { columns: 2 }, tablet: { columns: 2 } } } }),
  // The store's own payment methods; the heading names no trade (`NEUTRAL`).
  section("pay", paymentMethods(), { layout: "cells", align: "center", heading: L("طرق الدفع", "Ways to pay") }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "wide" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "shelf" }),
];

/** Generic shop labels this theme writes itself: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["pay.heading", "products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the hero's eyebrow is optional; its note is the first badge over the
 *   hero's note, both optional;
 * - the category line and the main grid's line are optional;
 * - "why here" is the promises (`promises.title` and `trust`), the title
 *   required, its line and each promise optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  "hero.note_value": optional("hero.badges.0"),
  "hero.note_line": optional("hero.note"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "why.heading": "promises.title",
  "why.line": optional("promises.line"),
  ...Object.fromEntries(
    range(KIT_COUNTS.trust).flatMap((i) => [
      [`why.feature.${i}.title`, optional(`trust.${i}.title`)],
      [`why.feature.${i}.line`, optional(`trust.${i}.line`)],
    ]),
  ),
  ...storyBinds(),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
