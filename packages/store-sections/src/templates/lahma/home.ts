/**
 * Lahma's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a butcher's counter (which meat, what people order,
 * what each kind is, one kind in full):
 *   1. hero          editorial `poster` on the brand red: the heading huge under one framed photo
 *   2. collections   the kinds as round photos, centred (a swipe row on a phone)
 *   3. products      the four most ordered (journey: best sellers), kit grid, the names over the photos
 *   4. cuts          the four kinds of meat, numbered ruled rows in two columns (the trade's own section)
 *   5. products-category-carousel   the store's 1st category, three across (library)
 *   6. banner        the banner photo with its words overlapping it (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    a letter on the page, last
 * No price sticker on the poster: a pack's "from" price is a figure a seller
 * must set, so `hero.badges` is not bound. No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  promisesBinds, type Bind,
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
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { LAHMA_KEY, RADIUS } from "./theme";

const section = kitSections(LAHMA_KEY);
const lib = themeLib(LAHMA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"));
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "poster", tone: "brand" }),
  section("collections", collectionGrid({ columns: 6 }), { link: SHOP, layout: "grid-rail", shape: "circle", align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "overlay", photo_ratio: "portrait" }),
  section("cuts", features(), { layout: "ruled", marker: "number", columns: 2, rules: true }),
  // The store's 1st kind, three across (a pack category holds at least three).
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "overlap", button_style: "solid" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  // Product promises, so no truck: nothing here speaks of delivery.
  section("promises", promises(), { icon_1: "shield", icon_2: "box", icon_3: "heart", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "page" }),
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
 * - the poster's eyebrow is optional;
 * - the category line, the main grid's line and the promises title are optional;
 * - the cuts are the kit's `features` (a title, then four items of a title
 *   and a line), the eyebrow and line optional;
 * - the banner's eyebrow and button are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "cuts.eyebrow": optional("features.eyebrow"),
  "cuts.heading": "features.title",
  "cuts.line": optional("features.line"),
  ...Object.fromEntries(
    range(KIT_COUNTS.features).flatMap((i) => [
      [`cuts.feature.${i}.title`, `features.items.${i}.title`],
      [`cuts.feature.${i}.line`, `features.items.${i}.line`],
    ]),
  ),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.button": optional("banner.cta"),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
