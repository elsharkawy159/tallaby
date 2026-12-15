/**
 * Nada's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a careful shopper's journey (what is it, which kind,
 * what do people order, can I trust the details, how do I order, my questions):
 *   1. hero          editorial `inline`: big plain type with a small photo set into the heading's line
 *   2. collections   square tiles, each name and its count in a row under the photo
 *   3. products      the four best sellers (journey), framed cards
 *   4. promises      four promises about the products
 *   5. products-category-carousel   the store's 1st category, three across (library)
 *   6. steps         how to order, four numbered steps on the sage shelf (written by the theme, true for every store)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. questions     the FAQ's questions in two ruled columns
 *   9. newsletter    a ruled sign-up on the paper, last; the sage brand footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, promisesBinds, type Bind,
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
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { steps } from "../kit/sections/steps";
import { themeLib, type ThemeSection } from "../kit/theme";
import { NADA_KEY, RADIUS } from "./theme";

const section = kitSections(NADA_KEY);
const lib = themeLib(NADA_KEY, RADIUS);
const SHOP = "/products";

/**
 * How to order, in four steps true for every store on Tallaby (the cart, then
 * the checkout's details, then the review and the store's payment methods).
 * Generic shop words that name no trade, so they stay with every pack (`NEUTRAL`).
 */
const HOW_TO_ORDER = {
  heading: L("كيف تطلب؟", "How to order"),
  title_1: L("اختر", "Choose"),
  line_1: L("تصفّح المنتجات واختر ما تحتاجه.", "Browse the products and pick what you need."),
  title_2: L("أضف إلى السلة", "Add to cart"),
  line_2: L("حدّد الحجم والكمية.", "Choose the size and quantity."),
  title_3: L("اطلب", "Order"),
  line_3: L("أكمل بيانات الطلب.", "Complete your order details."),
  title_4: L("تابع طلبك", "Track it"),
  line_4: L("تابع حالة طلبك حتى يصلك.", "Follow your order until it arrives."),
};

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "inline", tone: "page" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "square", label: "row", show_count: true }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "framed", photo_ratio: "square" }),
  section("promises", promises(), { icon_1: "shield", icon_2: "box", icon_3: "heart", icon_4: "chat" }),
  // The store's 1st category, three across: the demo's holds three (the row rule); a store's own fills the swipe.
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("steps", steps(), HOW_TO_ORDER),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("questions", faq(), { layout: "columns" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", frame: "ruled", tone: "page" }),
];

/** Generic shop words this theme writes itself: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = [
  ...Object.keys(HOW_TO_ORDER).map((setting) => `steps.${setting}`),
  "products-grid.text.وصل حديثًا",
  "products-grid.text.أحدث المنتجات في المتجر.",
];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero's eyebrow is optional;
 * - the promises' heading is optional;
 * - the home questions are the FAQ's own (`faq.line`, `faq.items`), as on the FAQ page.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...faqBinds("questions"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
