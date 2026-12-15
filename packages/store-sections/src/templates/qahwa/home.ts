/**
 * Qahwa's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a home barista's journey (which tool, what people
 * order, what to look at, what else for the corner):
 *   1. hero          editorial `poster` on the dark roast band: the big heading, three tags around a small photo
 *   2. collections   the categories as ringed round tiles in a row
 *   3. products      the four most ordered tools (journey: best sellers), kit grid, shelf cards, centred
 *   4. guide         what to look at in each tool: four numbered points beside the banner photo (the trade's own section)
 *   5. products-category-carousel   the store's 1st category, three across (library)
 *   6. story         one wide photo of the coffee corner with its story (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    a big sign-up on the dark roast band, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, promisesBinds, storyBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionRail } from "../kit/sections/collection-rail";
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
import { QAHWA_KEY, RADIUS } from "./theme";

const section = kitSections(QAHWA_KEY);
const lib = themeLib(QAHWA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "poster", tone: "brand" }),
  section("collections", collectionRail(), { link: SHOP, shape: "ring" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "shelf", align: "center" }),
  section("guide", features(), { layout: "photo", marker: "number", align: "start" }),
  // The store's 1st category, three across: a pack category holds three products (one full row, kit README).
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "wide" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  // Product promises: nothing in them speaks of delivery, so no truck.
  section("promises", promises(), { icon_1: "shield", icon_2: "box", icon_3: "chat", icon_4: "heart" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "brand" }),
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
 * Slot → setting. The kit defaults, with these changes:
 * - the poster's photo has no phone crop; its eyebrow and its three tags are the content's (all optional);
 * - the category line is optional;
 * - the guide is the kit's four features beside the banner photo, their eyebrow and line optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.sticker_top": optional("hero.badges.0"),
  "hero.sticker_big": optional("hero.badges.1"),
  "hero.sticker_bottom": optional("hero.badges.2"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "guide.eyebrow": optional("features.eyebrow"),
  "guide.heading": "features.title",
  "guide.line": optional("features.line"),
  "guide.image": "photos.banner",
  "guide.image_alt": "banner.alt",
  ...Object.fromEntries(PLACES.flatMap((i) => [[`guide.feature.${i}.title`, `features.items.${i}.title`], [`guide.feature.${i}.line`, `features.items.${i}.line`]])),
  ...storyBinds(),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
