/**
 * Rokn's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a decor shopper's journey (what is there, what do
 * people pick, what goes together, what else for that corner):
 *   1. hero          mosaic `collage`: the words, the main photo and two captioned photos of the range
 *   2. collections   the categories as round tiles in one centred row, with their counts
 *   3. products      the four most ordered pieces (journey: best sellers), kit grid, centred cards
 *   4. story         the styling story on the walnut band (photo-led break)
 *   5. products-category-carousel   the store's 1st category, three across (library)
 *   6. banner        the pack's banner photo inset on the cream shelf (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    a letter on the page, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, promisesBinds, storyBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionRail } from "../kit/sections/collection-rail";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, ROKN_KEY } from "./theme";

const section = kitSections(ROKN_KEY);
const lib = themeLib(ROKN_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "collage", link: SHOP, numbered: false }),
  section("collections", collectionRail(), { link: SHOP, shape: "circle", align: "center", show_count: true }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "centered", align: "center" }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "two-tone", tone: "brand", media_side: "end" }),
  // The store's 1st category, three across: a pack category holds three products (one full row, kit README).
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "start" }), { link: SHOP, layout: "inset", tone: "shelf" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("قطع أخرى يختارها العملاء.", "More pieces customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  // Product promises: nothing in them speaks of delivery, so no truck.
  section("promises", promises(), { icon_1: "heart", icon_2: "shield", icon_3: "box", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "page" }),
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
 * - the collage's main photo is the hero's wide photo, its eyebrow optional;
 *   its two other photos are the kit's slides (photo, title as the caption, alt);
 * - the category line is optional;
 * - the banner's eyebrow is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  ...Object.fromEntries([0, 1].flatMap((i) => [[`hero.tile.${i}.image`, `photos.slides.${i}`], [`hero.tile.${i}.image_alt`, `slides.${i}.alt`], [`hero.tile.${i}.caption`, `slides.${i}.title`]])),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
