/**
 * Tanzim's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, an organiser's journey (which room, what do people
 * order, will it fit, what else, any question):
 *   1. hero          split in a rounded panel on the page, the jars on a stage beside the words
 *   2. collections   the categories as a numbered index in two columns, with their counts
 *   3. products      the four most ordered (journey: best sellers), kit grid, plain square cards, category chips over them
 *   4. specs         what every product page states, four ruled numbered rows in two columns (the trade's own section)
 *   5. products-category-carousel   the store's 2nd category, three across (library)
 *   6. banner        the pack's wide banner photo on the cool shelf (photo-led break)
 *   7. questions     the pack's questions in two columns, the first open
 *   8. products-grid the library grid: the next four best sellers, none of the main grid's
 *   9. newsletter    a one-line sign-up between two hairlines, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { KIT_COUNTS } from "../editions/kit";
import { aboutPage } from "../kit/sections/about-page";
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faq } from "../kit/sections/faq";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, TANZIM_KEY } from "./theme";

const section = kitSections(TANZIM_KEY);
const lib = themeLib(TANZIM_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"));
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, media_side: "end", frame: "panel", tone: "page", image_shape: "stage" }),
  section("collections", collectionList(), { link: SHOP, style: "index", columns: 2, show_count: true, categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", photo_ratio: "square", links: "categories", links_style: "chips" }),
  section("specs", features(), { layout: "ruled", marker: "number", columns: 2 }),
  // The store's 2nd category, three across: a pack category holds three products (one full row, kit README).
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "wide", tone: "shelf" }),
  section("questions", faq(), { layout: "columns", open_first: true, heading: L("أسئلة شائعة", "Common questions") }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "page", frame: "ruled" }),
];

/** Generic shop labels this theme writes: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر.", "questions.heading"];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero shows the content's eyebrow over the heading, when it has one;
 * - the category line is optional;
 * - the specs are the kit's four features, their eyebrow and line optional;
 * - the banner's eyebrow is optional;
 * - the home's questions are the content's FAQ items (each optional), under its FAQ line.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "specs.eyebrow": optional("features.eyebrow"),
  "specs.heading": "features.title",
  "specs.line": optional("features.line"),
  ...Object.fromEntries(range(KIT_COUNTS.features).flatMap((i) => [[`specs.feature.${i}.title`, `features.items.${i}.title`], [`specs.feature.${i}.line`, `features.items.${i}.line`]])),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "questions.line": "faq.line",
  ...Object.fromEntries(
    range(KIT_COUNTS.faqItems).flatMap((i) => [
      [`questions.question.${i}.question`, optional(`faq.items.${i}.question`)],
      [`questions.question.${i}.answer`, optional(`faq.items.${i}.answer`)],
    ]),
  ),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
