/**
 * Roast's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, a coffee buyer's journey (which coffee, what people
 * order, how to choose, one kind in full, what is new):
 *   1. hero          full, `screen`: the roaster's drum edge to edge, the words at the start
 *   2. collections   the kinds of coffee as ringed photos in one row (a swipe row on a phone)
 *   3. products      the four most ordered (journey: best sellers), kit grid, shelf cards on the soft band
 *   4. steps         bean to cup, four numbered steps under a wide photo (photo-led break)
 *   5. products-category-carousel   the store's 1st category (library)
 *   6. promises      four promises
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a big sign-up on the brand brown, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, promisesBinds,
  stepsBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionRail } from "../kit/sections/collection-rail";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroFull } from "../kit/sections/hero-full";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { steps } from "../kit/sections/steps";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, ROAST_KEY } from "./theme";

const section = kitSections(ROAST_KEY);
const lib = themeLib(ROAST_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"));
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, align: "start", height: "screen", frame: "bleed" }),
  section("collections", collectionRail(), { link: SHOP, shape: "ring", align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "shelf", tone: "shelf", align: "center" }),
  section("steps", steps()),
  // The store's 1st kind, two across: the demo's category holds two (one full row); a store's own category fills the swipe.
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 2 }], nodes: { "منتجات القسم": { style: { columns: 2 }, tablet: { columns: 2 } } } }),
  // Product promises, so no truck: nothing here speaks of delivery.
  section("promises", promises(), { icon_1: "heart", icon_2: "shield", icon_3: "box", icon_4: "chat" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("أنواع أخرى للتجربة", "More to try"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "brand" }),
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
 * - the category line, the main grid's line and the promises title are optional;
 * - bean to cup is the kit's routine (`stepsBinds`: `features`), its photo
 *   the content's banner photo, optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...stepsBinds(),
  "steps.image": optional("photos.banner"),
  "steps.image_alt": optional("banner.alt"),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
