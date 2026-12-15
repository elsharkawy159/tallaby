/**
 * Zaki's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a smart home buyer's journey (which room or device,
 * where to start, what to check, one kind in depth, how it works at home):
 *   1. hero          split: the words beside the room photo in a soft panel
 *   2. collections   the categories as a numbered index, the first one's photo as a big tile
 *   3. products      the four featured devices (journey), kit grid, centred cards
 *   4. specs         what the shop writes down for every product, a numbered ruled list (the kit's features)
 *   5. products-category-carousel   the store's 1st category (library)
 *   6. banner        the banner photo with its words, inset on the shelf (photo-led break)
 *   7. questions     the shop's five questions, answered on the home (the trade's own section)
 *   8. products-grid the library grid: the best sellers
 *   9. newsletter    a split sign-up, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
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
import { RADIUS, ZAKI_KEY } from "./theme";

const section = kitSections(ZAKI_KEY);
const lib = themeLib(ZAKI_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, media_side: "end", frame: "panel", tone: "page" }),
  section("collections", collectionList(), { link: SHOP, style: "index", lead: "tile", categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "centered", align: "center" }),
  section("specs", features(), { layout: "ruled", marker: "number", columns: 2 }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "inset", tone: "shelf" }),
  section("questions", faq(), { layout: "split", open_first: true }),
  // The best sellers, next to the featured four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", limit: 8 }],
    links: { "/products": "/products?sort=popularity" },
    text: { "وصل حديثًا": L("الأكثر طلبًا", "Best sellers"), "أحدث المنتجات في المتجر.": L("المنتجات الأكثر طلبًا في المتجر.", "The shop's most ordered products.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "shelf" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the hero's eyebrow is optional;
 * - the category line and the main grid's line are optional;
 * - the specs list is the kit's `features` (a title, then four items of a
 *   title and a line); everything but the title optional;
 * - the banner's eyebrow and button are optional;
 * - the home's questions are the FAQ's items (`faq.items`) under the FAQ
 *   line, the same ones the FAQ page shows.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "specs.eyebrow": optional("features.eyebrow"),
  "specs.heading": "features.title",
  "specs.line": optional("features.line"),
  ...Object.fromEntries(
    range(KIT_COUNTS.features).flatMap((i) => [
      [`specs.feature.${i}.title`, optional(`features.items.${i}.title`)],
      [`specs.feature.${i}.line`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.button": optional("banner.cta"),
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
