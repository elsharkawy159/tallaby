/**
 * Sitara's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a modest-wear shopper's journey (what is new, which
 * kind, what is loved, how the cuts are made, what to layer):
 *   1. hero          split on the blush shelf: the season's rail inside an arch beside the words
 *   2. collections   the categories as round rings in one row (it swipes on a phone)
 *   3. products      the four most-loved pieces (journey: best sellers), kit grid, framed cards
 *   4. story         the cuts, the photo overlapping the words (photo-led break)
 *   5. products-category-carousel   the store's 3rd category, a row of 4 (library)
 *   6. banner        layers and scarves, a wide photo on the shelf (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, so none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    big, on plum; the plum brand footer closes the page
 * No React here.
 */
import { L } from "../../../designs/_kit";
import type { LiquidPage } from "../../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, promisesBinds,
  storyBinds, type Bind,
} from "../../kit/bind";
import { kitSections } from "../../kit/compose";
import { aboutPage } from "../../kit/sections/about-page";
import { collectionRail } from "../../kit/sections/collection-rail";
import { contactPage } from "../../kit/sections/contact-page";
import { faqPage } from "../../kit/sections/faq-page";
import { footerSection } from "../../kit/sections/footer";
import { headerSection } from "../../kit/sections/header";
import { heroSplit } from "../../kit/sections/hero-split";
import { newsletter } from "../../kit/sections/newsletter";
import { productsGrid } from "../../kit/sections/products-grid";
import { promises } from "../../kit/sections/promises";
import { story } from "../../kit/sections/story";
import { themeLib, type ThemeSection } from "../../kit/theme";
import { RADIUS, SITARA_KEY } from "./theme";

const section = kitSections(SITARA_KEY);
const lib = themeLib(SITARA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "end" }), { link: "/products?sort=newest", image_shape: "arch", tone: "shelf", eyebrow_style: "badge" }),
  section("collections", collectionRail(), { link: SHOP, shape: "ring" }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "framed" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "overlap" }),
  lib("products-category-carousel", { lists: [{ offset: 2 }, { categoryIndex: 3, limit: 4 }] }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "wide", tone: "shelf" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("قطع مطلوبة أخرى", "More favourites"), "أحدث المنتجات في المتجر.": L("قطع أخرى تختارها العميلات.", "More pieces customers choose.") },
  }),
  // Product promises, so no truck: nothing here speaks of delivery.
  section("promises", promises(), { icon_1: "heart", icon_2: "box", icon_3: "shield", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "brand" }),
];

/** Generic shop words this theme writes itself: they name no trade. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصلي معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the arch frames one photo, the wide one (no phone crop); the eyebrow is optional;
 * - the category line, the main grid's line and the promises title are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...storyBinds(),
  ...bannerBinds(),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
