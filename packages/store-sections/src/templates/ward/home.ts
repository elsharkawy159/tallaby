/**
 * Ward's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, an everyday care shopper's journey (face, body or
 * hair, which kind, what do people order, can I trust the details, how do I
 * order):
 *   1. hero          mosaic `bento`: face care large with the words, body and hair care beside it
 *   2. collections   round category tiles, centred (a rail on a phone)
 *   3. products      the four best sellers (journey), the names on the photos (overlay cards)
 *   4. promises      four promises in a ruled row
 *   5. products-category-carousel   the store's 2nd category, three across (library)
 *   6. order         how to order as a ruled, numbered list on the blush shelf (written by the theme, true for every store)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    split, on the tint, last; the columns footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, type Bind,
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
import { productsGrid } from "../kit/sections/products-grid";
import { textList } from "../kit/sections/text-list";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, WARD_KEY } from "./theme";

const section = kitSections(WARD_KEY);
const lib = themeLib(WARD_KEY, RADIUS);
const SHOP = "/products";

/**
 * How to order, four steps true for every store on Tallaby (the cart, then
 * the checkout's address and phone). Generic shop words that name no trade,
 * so they stay with every pack (`NEUTRAL`).
 */
const ORDER_HEADING = { heading: L("كيف تطلب؟", "How to order") };
const ORDER_STEPS = [
  { title: L("اختر", "Choose"), text: L("اختر المنتج المناسب لك.", "Pick the product that suits you.") },
  { title: L("أضف", "Add"), text: L("أضف المنتج إلى السلة.", "Add it to your cart.") },
  { title: L("اطلب", "Order"), text: L("أكمل الطلب بعنوانك ورقم هاتفك.", "Complete your order with your address and phone.") },
  { title: L("استلم", "Receive"), text: L("استلم طلبك على عنوانك.", "Receive your order at your address.") },
];

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "bento", link: SHOP }),
  section("collections", collectionGrid({ columns: 6 }), { link: SHOP, layout: "grid-rail", shape: "circle", align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "overlay", photo_ratio: "portrait" }),
  section("promises", features(), { layout: "ruled", marker: "none", rules: true, columns: 4 }),
  // The store's 2nd category, three across: the demo's holds three (the row rule); a store's own fills the swipe.
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("order", textList(), { layout: "steps", tone: "shelf", ...ORDER_HEADING }, ORDER_STEPS.map((settings) => ({ type: "item", settings }))),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "tint" }),
];

/** Generic shop words this theme writes itself: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = [
  "order.heading",
  ...ORDER_STEPS.flatMap((_, i) => [`order.item.${i}.title`, `order.item.${i}.text`]),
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
 * - the bento: the hero photo large with the words, the two slides' photos
 *   beside it, each captioned with its slide's title (optional);
 * - the promises are the kit's four (`trust`) under the promises heading (optional).
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  ...Object.fromEntries([0, 1].flatMap((i) => [[`hero.tile.${i}.image`, optional(`photos.slides.${i}`)], [`hero.tile.${i}.image_alt`, optional(`slides.${i}.alt`)], [`hero.tile.${i}.caption`, optional(`slides.${i}.title`)]])),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "promises.heading": optional("promises.title"),
  "promises.line": optional("promises.line"),
  ...Object.fromEntries([0, 1, 2, 3].flatMap((i) => [[`promises.feature.${i}.title`, `trust.${i}.title`], [`promises.feature.${i}.line`, `trust.${i}.line`]])),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
