/**
 * Safa's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, a careful buyer's journey (what is it, which step,
 * what do people order, why trust the details):
 *   1. hero          full, `banner` height in a dark panel frame: blank white bottles, the words centred
 *   2. collections   the ruled category index, the first one's photo large beside it
 *   3. products      the four best sellers (journey), plain tall cards, "View all" at the foot
 *   4. story         the ingredients story on one wide photo (photo-led break)
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. promises      four promises about the products, as icons
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a sign-up that asks the subscriber's skin type, last; the ruled line footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, promisesBinds, storyBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroFull } from "../kit/sections/hero-full";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { BEAUTY_LUXE_KEY, RADIUS } from "./theme";

const section = kitSections(BEAUTY_LUXE_KEY);
const lib = themeLib(BEAUTY_LUXE_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, align: "center", height: "banner", frame: "panel", tone: "dark" }),
  // Every category of the shop (Safa has eight).
  section("collections", collectionList(), { link: SHOP, style: "index", lead: "photo", show_count: true, categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", photo_ratio: "portrait", align: "center", all_position: "foot" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "wide", ratio: "landscape", button_style: "link" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }], nodes: { "صورة البطاقة": { style: { aspectRatio: "portrait" } } } }),
  section("promises", promises(), { icon_1: "shield", icon_2: "box", icon_3: "heart", icon_4: "chat" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "صورة البطاقة": { style: { aspectRatio: "portrait" } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "shelf", frame: "band" }),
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
 * - the hero's eyebrow is optional;
 * - the category line and the promises heading are optional;
 * - the newsletter's eyebrow and its four topics (`newsletter.interests`) are
 *   optional: without them it is a plain sign-up.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  "newsletter.eyebrow": optional("newsletter.eyebrow"),
  ...Object.fromEntries([0, 1, 2, 3].map((i) => [`newsletter.topic.${i}.label`, optional(`newsletter.interests.${i}`)])),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
