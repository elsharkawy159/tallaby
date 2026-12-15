/**
 * Loaf's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, a bakery shopper's journey (what is baked here, which
 * kind, what do people order, what is in it, how do I order):
 *   1. hero          full: the oven photo edge to edge, one big word over a scrim (a tall crop on a phone)
 *   2. collections   the categories as big rounded photo tiles, the name on a flour-white tag (4 across, 2 on a phone)
 *   3. products      the four most ordered (journey: best sellers), kit grid, big rounded framed cards
 *   4. story         what each product's page tells you, photo first (photo-led break)
 *   5. products-category-carousel   the store's 4th category, priciest first, three products (library)
 *   6. steps         how to order, four numbered steps under a wide photo (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, so none of the main grid's (2 across on a tablet)
 *   8. newsletter    light, last; the one-line footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroFull } from "../kit/sections/hero-full";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { steps } from "../kit/sections/steps";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { LOAF_KEY, RADIUS } from "./theme";

const section = kitSections(LOAF_KEY);
const lib = themeLib(LOAF_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("line");

/**
 * How to order, in four steps true for every store on Tallaby (the cart, then
 * the checkout's address and phone, then the review and the store's payment
 * methods). Generic shop words that name no trade, so they stay with every pack
 * (`NEUTRAL`); a pack's `features` are what it offers, not a sequence, so they
 * are not bound here.
 */
const HOW_TO_ORDER = {
  heading: L("كيف تطلب؟", "How to order"),
  title_1: L("تصفّح", "Browse"),
  line_1: L("تصفّح الأقسام واختر ما يناسبك.", "Browse the categories and pick what you like."),
  title_2: L("أضف إلى السلة", "Add to cart"),
  line_2: L("أضف المنتجات إلى سلتك.", "Add the products to your cart."),
  title_3: L("أدخل بياناتك", "Add your details"),
  line_3: L("اكتب العنوان ورقم الهاتف.", "Enter your address and phone number."),
  title_4: L("أكّد الطلب", "Confirm"),
  line_4: L("راجع الطلب واختر طريقة الدفع.", "Review your order and choose how to pay."),
};

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP }),
  section("collections", collectionGrid({ columns: 4, label: "on" }), { link: SHOP }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "framed" }),
  section("story", story({ mediaSide: "start" }), { link: SHOP }),
  // The store's 4th category, priciest first. In the bakery pack it holds none of the four best sellers, and it opens
  // with a product the library grid below does not lead with. Three across (the row rule, `validateEdition`): every
  // bakery pack category holds three products. The platform's carousel still sizes its cards for 4 on a computer (it
  // reads no columns), so three leave the 4th place empty there; full on a tablet (3) and a phone (swipe). The known
  // platform gap of plan task 9 (kit README).
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3, sort: "price-desc" }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("steps", steps(), HOW_TO_ORDER),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  // 2 across on a tablet (two rows of 2, never 3 + 1).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter" }),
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
 * - the full hero takes the wide photo and, on a phone, the tall crop;
 * - the category line is optional (the part hides);
 * - the how-to-order photo is the content's banner photo (the bakery pack's
 *   bread shelf), optional: without it the steps stand alone on their band.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  "steps.image": optional("photos.banner"),
  "steps.image_alt": optional("banner.alt"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
