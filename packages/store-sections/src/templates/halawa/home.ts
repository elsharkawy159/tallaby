/**
 * Halawa's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, a sweets counter (what is on the trays, which kind,
 * what people order, how to keep it):
 *   1. hero          mosaic `ticket`: one big tray photo, the words on a paper ticket, two captioned photos beside it
 *   2. collections   the kinds as round photos in one row (a swipe row on a phone)
 *   3. products      the four most ordered (journey: best sellers), kit grid, centred cards
 *   4. story         the story on a two-tone band (photo-led break)
 *   5. products-category-carousel   the store's 1st category, three across (library)
 *   6. care          how the sweets are kept, ticked columns (the trade's own section)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a big sign-up on the light brand colour, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionRail } from "../kit/sections/collection-rail";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { HALAWA_KEY, RADIUS } from "./theme";

const section = kitSections(HALAWA_KEY);
const lib = themeLib(HALAWA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "ticket", link: SHOP, numbered: false }),
  section("collections", collectionRail(), { link: SHOP, shape: "circle", align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "centered", align: "center" }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "two-tone", tone: "page" }),
  // The store's 1st kind, three across (a pack category holds at least three).
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("care", features(), { layout: "columns", marker: "check", align: "center", tone: "shelf" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("أكمل طلبك", "Complete your order"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "tint" }),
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
 * - the ticket's eyebrow is optional; its two side photos are the kit's
 *   slides (photo, title as the caption, alt), optional;
 * - the category line and the main grid's line are optional;
 * - the story's eyebrow and button are optional;
 * - the care columns are the kit's `features` (a title, then four items of
 *   a title and a line), everything but the title optional.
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
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  "story.button": optional("story.cta"),
  "care.eyebrow": optional("features.eyebrow"),
  "care.heading": "features.title",
  "care.line": optional("features.line"),
  ...Object.fromEntries(
    range(KIT_COUNTS.features).flatMap((i) => [
      [`care.feature.${i}.title`, optional(`features.items.${i}.title`)],
      [`care.feature.${i}.line`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
