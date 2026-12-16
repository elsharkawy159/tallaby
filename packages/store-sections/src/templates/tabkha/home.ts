/**
 * Tabkha's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the copy
 * lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a home-food shopper's journey (what is cooking, the
 * menu, what people order, how to order in time, one kind in full, whose
 * kitchen it is, more dishes):
 *   1. hero          mosaic `collage`: the words, the molokhia pot, the table spread lower at the end (the signature)
 *   2. collections   the menu: ruled rows with a small photo and the count, the first category's photo beside them
 *   3. products      the four most ordered (journey: best sellers), kit grid, centred cards on the white stage
 *   4. steps         how to order, four numbered steps (a real sequence) under the long-table photo (photo-led break)
 *   5. products-category-carousel   the store's 3rd category (the sides), priciest first, three products (library)
 *   6. story         from our kitchen, photo first; the photo drifts (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's (2 across on a tablet)
 *   8. newsletter    on the vine-leaf band, last; the brand footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts), except the main grid's reveal and the newsletter's blur (below).
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, stepsBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { steps } from "../kit/sections/steps";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, TABKHA_KEY } from "./theme";

const section = kitSections(TABKHA_KEY);
const lib = themeLib(TABKHA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"));
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  // No numbers on the collage: the steps are the page's only sequence.
  section("hero", heroMosaic(), { layout: "collage", link: SHOP, numbered: false }),
  // A menu, not a grid of tiles: rows with a small photo, the dish count, the first category's photo beside them.
  // Rows, not `index`: the index style numbers the categories, and they are no sequence.
  section("collections", collectionList(), { link: SHOP, style: "rows", lead: "photo", show_count: true, categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts). The dishes unmask in turn: the level would blur the
  // grid (it marks no single photo), so the reveal entrance is set here (home.ts wins over the level).
  section("products", productsGrid(), { card_style: "centered", motion_entrance: "reveal" }),
  section("steps", steps()),
  // The store's 3rd category, priciest first. In the demo it holds none of either grid's products. Three across (a
  // category holds at least three); the platform's carousel still sizes for 4 on a computer (kit README, known gap).
  lib("products-category-carousel", { lists: [{ offset: 2 }, { categoryIndex: 3, limit: 3, sort: "price-desc" }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "split", ratio: "portrait", button_style: "link" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  // 2 across on a tablet (two rows of 2, never 3 + 1).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  // Words only (no photo bound): its heading and form blur in, where the level would unmask a photo it never shows.
  section("newsletter", newsletter(), { form: "newsletter", tone: "shelf", motion_entrance: "blur" }),
];

/** Generic shop words this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the collage's main photo is the tall hero photo (both are 4:5) with the
 *   hero's alt; its second photo is the wide one, alt from the first slide's
 *   (optional);
 * - the category line is optional;
 * - the how-to-order band is the kit's `features` (`stepsBinds`): the
 *   sequence is the content's, since a home cook's day-ahead step is the
 *   trade's; its photo is the banner's, optional;
 * - the story's eyebrow and button are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.tall",
  "hero.image_alt": "hero.alt",
  "hero.tile.0.image": "photos.hero.wide",
  "hero.tile.0.image_alt": optional("slides.0.alt"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...stepsBinds(),
  "steps.image": optional("photos.banner"),
  "steps.image_alt": optional("banner.alt"),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  "story.button": optional("story.cta"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
