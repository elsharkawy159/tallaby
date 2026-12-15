/**
 * Kawetch's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a driver's journey (what size, which kind, what do
 * people order, how do I read my size, the tyres in full, still not sure,
 * more):
 *   1. hero          full, on a panel: the size question and a search box over the stacked tyres
 *   2. collections   wide photo tiles in a swipe row
 *   3. products      the four most ordered products (journey), centred cards
 *   4. steps         how to find your tyre size, four numbered steps on the grey shelf
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. help          a note for anyone not sure of their size, with a button to contact
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a sign-up beside the grey shelf, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, stepsBinds,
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
import { richText } from "../kit/sections/rich-text";
import { steps } from "../kit/sections/steps";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, TYRE_KEY } from "./theme";

const section = kitSections(TYRE_KEY);
const lib = themeLib(TYRE_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, search: true, height: "banner", frame: "panel", tone: "dark", align: "center" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "rail", shape: "landscape", label: "below" }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "centered" }),
  section("steps", steps()),
  // The store's 1st category (tyres, in the demo), a row of four.
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("help", richText(), { layout: "callout", icon: "chat", tone: "page", link: "/contact" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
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

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the hero is the question (hero title and line) over the search box with
 *   the store's search hint (`labels.search`); its eyebrow is optional;
 * - the category line is optional;
 * - the steps are the kit's `features` (a title, then four steps);
 * - the help note is the shop's own (`custom.help-*`, optional: without them
 *   the note is not drawn).
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.search_placeholder": "labels.search",
  "hero.image": "photos.hero.wide",
  "hero.image_tall": "photos.hero.tall",
  "hero.image_alt": "hero.alt",
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...stepsBinds(),
  "help.eyebrow": optional("custom.help-eyebrow"),
  "help.heading": optional("custom.help-title"),
  "help.text": optional("custom.help-line"),
  "help.button": optional("custom.help-cta"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
