/**
 * Garage's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a driver's journey (what is in season, which aisle,
 * what do drivers pick, what should I check, one aisle in full, more):
 *   1. hero          editorial `poster` on the black band: a top line, the workshop photo, the yellow sticker
 *   2. collections   square photo tiles with the names on tags and big numbers
 *   3. products      the drivers' picks (journey: best sellers), framed square cards, category chips
 *   4. checks        four ruled, numbered checks before you order
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. marquee       the kinds of product, huge, moving on the page
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a sign-up beside the concrete shelf, last; the black brand footer closes the page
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
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroEditorial } from "../kit/sections/hero-editorial";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { textMarquee } from "../kit/sections/text-marquee";
import { themeLib, type ThemeSection } from "../kit/theme";
import { GARAGE_KEY, RADIUS } from "./theme";

const section = kitSections(GARAGE_KEY);
const lib = themeLib(GARAGE_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "poster", tone: "brand" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "square", label: "on", numbers: true }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "framed", photo_ratio: "square", links: "categories", links_style: "chips" }),
  section("checks", features(), { layout: "ruled", marker: "number", columns: 4, rules: true }),
  // The store's 1st category (tools, in the demo), a row of four.
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("marquee", textMarquee(), { size: "huge", tone: "page", separator: "star" }),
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

const PLACES = [0, 1, 2, 3];

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the poster's eyebrow is optional; its sticker is the hero's three tags
 *   (optional: without the middle one the sticker is not drawn);
 * - the category line is optional;
 * - the checks are the kit's four features, their eyebrow and line optional;
 * - the moving words are the kinds of product the shop sells
 *   (`custom.word-N`, optional: without them the line is not drawn).
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.sticker_top": optional("hero.badges.0"),
  "hero.sticker_big": optional("hero.badges.1"),
  "hero.sticker_bottom": optional("hero.badges.2"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "checks.eyebrow": optional("features.eyebrow"),
  "checks.heading": "features.title",
  "checks.line": optional("features.line"),
  ...Object.fromEntries(PLACES.flatMap((i) => [[`checks.feature.${i}.title`, `features.items.${i}.title`], [`checks.feature.${i}.line`, `features.items.${i}.line`]])),
  ...Object.fromEntries([0, 1, 2, 3].map((i) => [`marquee.phrase.${i}.text`, optional(`custom.word-${i + 1}`)])),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
