/**
 * Hekaya's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a book buyer's journey (what is new, which shelf,
 * what others read, what to check, one shelf in depth, the shop, more of it):
 *   1. hero          split: the words on the navy panel with a badge, the books photo at the start
 *   2. collections   every shelf as a portrait card
 *   3. products      the four most ordered (journey: best sellers), framed cards
 *   4. kinds         what every book's page lists, a bento with a navy tile
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. story         the heading, a wide photo of full shelves, then the words (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a big sign-up on the cream shelf, last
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
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { HEKAYA_KEY, RADIUS } from "./theme";

const section = kitSections(HEKAYA_KEY);
const lib = themeLib(HEKAYA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "start" }), { link: SHOP, media_side: "start", tone: "brand", eyebrow_style: "badge" }),
  // Every shelf of the shop (Hekaya has five), one row of portrait cards on a computer.
  section("collections", collectionGrid({ columns: 5 }), { link: SHOP, shape: "portrait", label: "card", align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "framed", photo_ratio: "portrait" }),
  section("kinds", features(), { layout: "bento", marker: "icon", icon_style: "circle", tone: "shelf" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "wide", button_style: "link" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "shelf" }),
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
 * - the hero's eyebrow (the badge) is optional;
 * - the category line and the main grid's line are optional;
 * - the kinds are the kit's `features` (a title, then four items of a title
 *   and a line); everything but the title optional;
 * - the story's eyebrow and button are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "kinds.eyebrow": optional("features.eyebrow"),
  "kinds.heading": "features.title",
  "kinds.line": optional("features.line"),
  ...Object.fromEntries(
    range(4).flatMap((i) => [
      [`kinds.feature.${i}.title`, optional(`features.items.${i}.title`)],
      [`kinds.feature.${i}.line`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  "story.button": optional("story.cta"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
