/**
 * Mawja's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, lists, the form kind): the copy lives
 * in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a swimwear shopper's walk before a trip to the sea
 * (what is here, which kind, what do people choose, from swimsuit to towel,
 * the kids' pieces, the beach bag, more to choose from, what to expect, keep
 * in touch):
 *   1. hero          split: the words on the page colour at the start, the sea from a white terrace bleeding to the
 *                    screen edge at the end, no scrim, so the noon light stays bright (the signature); it drifts on
 *                    scroll; a tall phone crop under 700px
 *   2. collections   the categories as a rail of round tiles, centred
 *   3. products      the four most ordered (journey: best sellers), plain cards on the sand band, every packshot on the
 *                    white square stage
 *   4. banner        the wide sea and sand, the words under it (photo-led break)
 *   5. products-category-carousel   the store's 3rd category, priciest first, three products (library)
 *   6. story         the beach bag, photo at the start in a tall frame (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's (2 across on a tablet)
 *   8. promises      three promises about the products and the catalogue
 *   9. newsletter    a centred sign-up on the sea-blue band, last; the columns footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionRail } from "../kit/sections/collection-rail";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { MAWJA_KEY, RADIUS } from "./theme";

const section = kitSections(MAWJA_KEY);
const lib = themeLib(MAWJA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

/**
 * Motion: the theme's level is `cinematic` (index.ts; `MOTION_LEVEL_RULES` sets every kit body section but the hero).
 * The level would fade the hero's words out as they leave; the hero's sea photo drifts instead (parallax), since the sea
 * is the signature (a section has one scroll effect; zoom is for full-bleed sections only). Its words are on screen at
 * load, so no entrance.
 */
export const HOME: readonly ThemeSection[] = [
  // A split hero, not the full one: the full hero always lays its scrim over the photo, which darkens the bright sea.
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, media_side: "end", frame: "bleed", tone: "page", image_shape: "fill", motion_scroll: "parallax" }),
  section("collections", collectionRail(), { link: SHOP, align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts). Plain cards on the sand band; the white stage frames
  // each flat lay.
  section("products", productsGrid(), { card_style: "plain", tone: "shelf", align: "center" }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "wide", tone: "page", button_style: "outline" }),
  // The store's 3rd category, priciest first. In the demo it holds none of the main grid's or the library grid's
  // products. Three across (the row rule): every demo category holds three products.
  lib("products-category-carousel", { lists: [{ offset: 2 }, { categoryIndex: 3, limit: 3, sort: "price-desc" }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("story", story({ mediaSide: "start" }), { link: SHOP, media_side: "start", layout: "split", ratio: "portrait", button_style: "link", section_space: "large" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  // 2 across on a tablet (two rows of 2, never 3 + 1).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  // Three promises about the catalogue (the 4th place is optional and empty in the demo). No truck, shield or refresh,
  // which would read as delivery, protection or exchange promises the seller may not make.
  section("promises", promises(), { icon_1: "box", icon_2: "heart", icon_3: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", tone: "brand", frame: "band" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero takes the content's eyebrow over the heading when it has one, and the tall phone crop;
 * - the category line is optional;
 * - the wide sea band is the kit's banner (a `story`), its eyebrow optional;
 * - the promises are the kit's trust lines, with no heading, the 4th place optional;
 * - the About photo is the content's own (`photos.about`), else the story's.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...storyBinds(),
  ...Object.fromEntries([0, 1, 2].flatMap((i) => [[`promises.title_${i + 1}`, `trust.${i}.title`], [`promises.line_${i + 1}`, `trust.${i}.line`]])),
  "promises.title_4": optional("trust.3.title"),
  "promises.line_4": optional("trust.3.line"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
