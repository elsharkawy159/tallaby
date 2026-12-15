/**
 * Garagy's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a car owner's journey (which kind, the wash first,
 * what can I count on, what do people order, how to order, more):
 *   1. hero          split on the indigo panel: the words, wash foam on a mirror, a second button to contact
 *   2. collections   the categories as round chips in one centred row, with their counts
 *   3. products-category-carousel   the store's 1st category right under them, a row of 4 (library)
 *   4. promises      four plain promises about the products
 *   5. products      the four most ordered products (journey), soft shelf cards
 *   6. steps         how to order, four numbered steps (written by the theme, true for every store)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a letter on the cool shelf, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, promisesBinds,
  type Bind,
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
import { themeLib, type ThemeSection } from "../kit/theme";
import { GARAGY_KEY, RADIUS } from "./theme";

const section = kitSections(GARAGY_KEY);
const lib = themeLib(GARAGY_KEY, RADIUS);
const SHOP = "/products";

/**
 * How to order, in four steps true for every store on Tallaby (the cart, then
 * the checkout's details, then the store's payment and delivery options).
 * Generic shop words that name no trade, so they stay with every pack (`NEUTRAL`).
 */
const HOW_TO_ORDER = {
  heading: L("كيف تطلب؟", "How to order"),
  title_1: L("اختر", "Choose"),
  line_1: L("تصفّح الأقسام واقرأ تفاصيل كل منتج.", "Browse the categories and read each product’s details."),
  title_2: L("أضف إلى السلة", "Add to cart"),
  line_2: L("اختر النوع والكمية.", "Pick the type and quantity."),
  title_3: L("اطلب", "Order"),
  line_3: L("أكمل بيانات الطلب من هاتفك.", "Complete your order details from your phone."),
  title_4: L("ادفع", "Pay"),
  line_4: L("تظهر طرق الدفع والتوصيل عند إتمام الطلب.", "Payment and delivery options are shown at checkout."),
};

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "start" }), { link: SHOP, link2: "/contact", media_side: "start", frame: "panel", tone: "brand", image_shape: "fill" }),
  section("collections", collectionRail(), { link: SHOP, shape: "circle", align: "center", show_count: true }),
  // The store's 1st category (wash, in the demo) right under the categories, a row of four.
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  // Product promises: nothing in them speaks of delivery, so no truck.
  section("promises", promises(), { icon_1: "box", icon_2: "shield", icon_3: "refresh", icon_4: "chat" }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "shelf" }),
  section("steps", steps(), HOW_TO_ORDER),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "shelf" }),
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
 * Slot → setting. The kit's binds where they fit, and:
 * - the hero's eyebrow and its second button (to contact) are optional;
 * - the category line and the promises' heading are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.button2": optional("hero.cta2"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...productsBinds(),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
