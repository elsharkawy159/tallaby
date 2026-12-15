/**
 * Shanta's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a handbag shopper's journey (which kind of bag, what
 * do people carry, what is it made of, what is in it):
 *   1. hero          editorial, `below`: the heading set big, the bag on its plinth in a small frame off to one side
 *   2. collections   the bag types on portrait tiles, the name and the count under each (4 across, 2 on a phone)
 *   3. products      the four most ordered (journey: best sellers), kit grid, centred cards on the white stage
 *   4. story         the leather and stitching up close, on the mineral band (photo-led break)
 *   5. products-category-carousel   the store's 1st category, priciest first (library)
 *   6. anatomy       one bag, point by point, beside its photo (the trade's own section; the photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. promises      four promises before you order
 *   9. newsletter    a short letter for new styles, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  promisesBinds, storyBinds, type Bind,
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
import { RADIUS, SHANTA_KEY } from "./theme";

const section = kitSections(SHANTA_KEY);
const lib = themeLib(SHANTA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "below" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "portrait", show_count: true, align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "centered", align: "center" }),
  section("story", story({ mediaSide: "start" }), { link: "/products?sort=newest", layout: "inset", tone: "shelf", ratio: "square" }),
  // The store's 1st category, priciest first: in the handbags pack (totes) it opens with a bag the main grid does not show.
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4, sort: "price-desc" }] }),
  // One bag explained beside its photo: the pack's anatomy photo (`photos.look`), else its banner photo, and four numbered notes.
  section("anatomy", features(), { layout: "photo", marker: "number", align: "start" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  // Product promises: nothing in them speaks of delivery, so no truck.
  section("promises", promises(), { icon_1: "box", icon_2: "shield", icon_3: "heart", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "shelf" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const NOTES = [0, 1, 2, 3];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero's framed photo is the tall crop (the bag on its plinth), the
 *   wide one when a content has none;
 * - the category line is optional;
 * - the anatomy reads the pack's own photo of one bag (`photos.look`, the
 *   handbags pack's), else its banner photo, and the kit's four features.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.image": firstOf("photos.hero.tall", "photos.hero.wide"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  "anatomy.eyebrow": optional("features.eyebrow"),
  "anatomy.heading": "features.title",
  "anatomy.line": optional("features.line"),
  "anatomy.image": firstOf("photos.look.src", "photos.banner"),
  "anatomy.image_alt": firstOf("look.alt", "banner.alt"),
  ...Object.fromEntries(NOTES.flatMap((i) => [[`anatomy.feature.${i}.title`, `features.items.${i}.title`], [`anatomy.feature.${i}.line`, `features.items.${i}.line`]])),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
