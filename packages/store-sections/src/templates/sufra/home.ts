/**
 * Sufra's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a table-setter's journey (which department, the set
 * people pick, how to care for it, what else for the table, any question):
 *   1. hero          split edge to edge: the laid table fills one half, the words on the green band
 *   2. collections   the departments on portrait tiles with their counts, centred
 *   3. products      the four most ordered (journey: best sellers), kit grid, plain square cards on the cream shelf
 *   4. story         the care story beside a round photo (photo-led break)
 *   5. products-category-carousel   the store's 1st category, three across (library)
 *   6. banner        the pack's banner photo overlapping its words (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. questions     the pack's questions beside their heading, the first open
 *   9. newsletter    a sign-up card on the shelf, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faq } from "../kit/sections/faq";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, SUFRA_KEY } from "./theme";

const section = kitSections(SUFRA_KEY);
const lib = themeLib(SUFRA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, media_side: "end", frame: "bleed", tone: "brand", image_shape: "fill" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "portrait", show_count: true, align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", photo_ratio: "square", tone: "shelf", align: "center" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "circle", tone: "page" }),
  // The store's 1st category, three across: a pack category holds three products (one full row, kit README).
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "overlap" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("قطع أخرى يختارها العملاء.", "More pieces customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("questions", faq(), { layout: "split", open_first: true, heading: L("أسئلة شائعة", "Common questions") }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", frame: "card", tone: "shelf" }),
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
 * - the category line and the products' eyebrow and line are optional;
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
  "products.line": optional("products.primary.line"),
  "products.eyebrow": optional("products.primary.eyebrow"),
  ...storyBinds(),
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
