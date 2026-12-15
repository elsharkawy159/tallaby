/**
 * Stride's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a runner's journey (the season, which kind, what
 * runners order, what to check, recovery, more):
 *   1. hero          mosaic `ticket`: running shoes on grass, a numbered paper ticket, two campaign tiles
 *   2. collections   the three kinds as wide photo cards with their counts
 *   3. products      the four most ordered (journey: best sellers), shelf cards, category chips over them
 *   4. checks        what every product page lists, beside ropes and weights (photo-led break)
 *   5. products-category-carousel   the store's 2nd category, a row of 4 (library)
 *   6. promises      four product promises (a break between the two product sections)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a split sign-up on the petrol band, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, promisesBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, STRIDE_KEY } from "./theme";

const section = kitSections(STRIDE_KEY);
const lib = themeLib(STRIDE_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"));
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "ticket", link: SHOP, numbered: true }),
  // Every kind of the shop (Stride has three), as wide cards.
  section("collections", collectionGrid({ columns: 3, label: "card", shape: "landscape" }), { link: SHOP, show_count: true }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "shelf", links: "categories", links_style: "chips" }),
  section("checks", features(), { layout: "photo", marker: "check", align: "start", tone: "shelf" }),
  // The store's 2nd category, a row of 4.
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 4 }] }),
  // Product promises, so no truck: nothing here speaks of delivery.
  section("promises", promises(), { icon_1: "box", icon_2: "shield", icon_3: "heart", icon_4: "chat" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "brand" }),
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
 * - the ticket: the hero photo, then the two slides' photos as its tiles,
 *   each captioned with its slide's title (optional: a tile without its photo
 *   is dropped);
 * - the category line and the main grid's line are optional;
 * - the checks are the kit's `features` (a title, then four items of a title
 *   and a line) beside the story photo; everything but the title optional;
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
  ...Object.fromEntries([0, 1].flatMap((i) => [[`hero.tile.${i}.image`, optional(`photos.slides.${i}`)], [`hero.tile.${i}.image_alt`, optional(`slides.${i}.alt`)], [`hero.tile.${i}.caption`, optional(`slides.${i}.title`)]])),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "checks.eyebrow": optional("features.eyebrow"),
  "checks.heading": "features.title",
  "checks.line": optional("features.line"),
  "checks.image": optional("photos.story"),
  "checks.image_alt": optional("story.alt"),
  ...Object.fromEntries(
    range(4).flatMap((i) => [
      [`checks.feature.${i}.title`, optional(`features.items.${i}.title`)],
      [`checks.feature.${i}.line`, optional(`features.items.${i}.line`)],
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
