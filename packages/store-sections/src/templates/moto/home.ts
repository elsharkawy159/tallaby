/**
 * Moto's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a rider's journey (which gear, what do riders pick,
 * who are we, the bike's own kit, what should I know, more):
 *   1. hero          split: the words beside the white helmet on a bike
 *   2. collections   the categories as a ruled index with their counts, like a parts list
 *   3. products      the riders' favourites (journey: best sellers), plain cards on the warm-grey band
 *   4. statement     one sentence about the shop in big type (break)
 *   5. products-category-carousel   the store's 3rd category, a row of 4 (library)
 *   6. questions     good to know, in numbered rows
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a red sign-up strip, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faq } from "../kit/sections/faq";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { richText } from "../kit/sections/rich-text";
import { themeLib, type ThemeSection } from "../kit/theme";
import { MOTO_KEY, RADIUS } from "./theme";

const section = kitSections(MOTO_KEY);
const lib = themeLib(MOTO_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, media_side: "end", frame: "bleed", tone: "page", image_shape: "fill" }),
  section("collections", collectionList(), { link: SHOP, style: "index", show_count: true, categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "plain", tone: "shelf" }),
  section("statement", richText(), { layout: "statement", tone: "page", align: "center", link: "/about", button_style: "link" }),
  // The store's 3rd category (for the bike, in the demo), a row of four.
  lib("products-category-carousel", { lists: [{ offset: 2 }, { categoryIndex: 3, limit: 4 }] }),
  section("questions", faq(), { layout: "numbered" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "brand" }),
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
 * - the hero's eyebrow is optional;
 * - the category line is optional;
 * - the statement is the kit's story copy: its eyebrow, title, text and
 *   button (to the about page);
 * - the home questions are the FAQ's own (`faq.line`, `faq.items`), as on the FAQ page.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "statement.eyebrow": "story.eyebrow",
  "statement.heading": "story.title",
  "statement.text": "story.text",
  "statement.button": "story.cta",
  ...faqBinds("questions"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
