/**
 * Core's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a buyer kitting out a gym (one piece to start, which
 * aisle, what others order, the space, the dumbbells, what to check):
 *   1. hero          mosaic `bento`: the words, the kettlebell rack tall, the first featured product, a black note
 *   2. collections   the aisles as a numbered index in two columns, with counts
 *   3. products      the four most ordered (journey: best sellers), plain square cards on the grey shelf
 *   4. banner        a home gym beside its words on the black band (photo-led break)
 *   5. products-category-carousel   the store's 2nd category, a row of 4 (library)
 *   6. specs         what every product page lists, beside its title, with checks
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. promises      four product promises
 *   9. newsletter    a black sign-up strip, last
 * The hero's product tile links to its page and carries no cart button: the
 * home's one buying grid is the main one (`testLiquidTemplate`). No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, promisesBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { CORE_KEY, RADIUS } from "./theme";

const section = kitSections(CORE_KEY);
const lib = themeLib(CORE_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_categories: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  // The words, a tall photo, the store's first featured product (a link, no cart button) and a note, as tiles.
  section("hero", heroMosaic(), { layout: "bento", link: SHOP }),
  // Every aisle of the shop (Core has eight).
  section("collections", collectionList(), { link: SHOP, style: "index", columns: 2, show_count: true, categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "plain", photo_ratio: "square", tone: "shelf", all_position: "foot" }),
  section("banner", story({ mediaSide: "start" }), { link: SHOP, layout: "wide", tone: "brand", media_side: "start" }),
  // The store's 2nd category, a row of 4.
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 4 }] }),
  section("specs", features(), { layout: "side", marker: "check" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  // Product promises, so no truck: nothing here speaks of delivery.
  section("promises", promises(), { icon_1: "box", icon_2: "shield", icon_3: "heart", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "brand" }),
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
 * - the hero's eyebrow is optional; its note is the first promise (title
 *   and line), optional;
 * - the category line and the main grid's line are optional;
 * - the banner's eyebrow and button are optional;
 * - the specs are the kit's `features` (a title, then four items of a title
 *   and a line); everything but the title optional;
 * - the promises title is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  "hero.note_value": optional("trust.0.title"),
  "hero.note_line": optional("trust.0.line"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.button": optional("banner.cta"),
  "specs.eyebrow": optional("features.eyebrow"),
  "specs.heading": "features.title",
  "specs.line": optional("features.line"),
  ...Object.fromEntries(
    range(4).flatMap((i) => [
      [`specs.feature.${i}.title`, optional(`features.items.${i}.title`)],
      [`specs.feature.${i}.line`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
