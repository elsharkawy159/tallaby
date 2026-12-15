/**
 * Sabaha's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a summer shopper's journey (which kind, what do
 * people order, what is in the shop, one kind in full, what can I count on,
 * more):
 *   1. hero          full: the pool edge to edge, the words centred over its scrim, a second button to new in
 *   2. collections   square tiles with the names on the photo, four across (a swipe row on a phone)
 *   3. products      the four most ordered products (journey), centred cards on the pale-water band, category chips
 *   4. marquee       the shop's three words moving on the teal band
 *   5. products-category-carousel   the store's 2nd category, two across (library)
 *   6. promises      four plain promises about the products
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a slim sign-up strip, last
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
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroFull } from "../kit/sections/hero-full";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { textMarquee } from "../kit/sections/text-marquee";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, SABAHA_KEY } from "./theme";

const section = kitSections(SABAHA_KEY);
const lib = themeLib(SABAHA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"), { show_wishlist: true });
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, link2: "/products?sort=newest", button2_style: "outline", height: "screen", align: "center", frame: "bleed", tone: "dark" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "grid-rail", shape: "square", label: "on" }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "centered", photo_ratio: "square", tone: "shelf", links: "categories", links_style: "chips" }),
  section("marquee", textMarquee(), { size: "large", tone: "brand", separator: "dot" }),
  // The store's 2nd category, two across: the demo's holds two (one full row); a store's own fills the swipe.
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 2 }], nodes: { "منتجات القسم": { style: { columns: 2 }, tablet: { columns: 2 } } } }),
  // Product promises: nothing in them speaks of delivery, so no truck.
  section("promises", promises(), { icon_1: "box", icon_2: "shield", icon_3: "heart", icon_4: "chat" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "tint" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the hero's eyebrow and its second button (to new in) are optional;
 * - the category line and the promises' heading are optional;
 * - the moving words are the hero's three tags (optional: without them the
 *   line is not drawn).
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.button2": optional("hero.cta2"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...Object.fromEntries([0, 1, 2].map((i) => [`marquee.phrase.${i}.text`, optional(`hero.badges.${i}`)])),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
