/**
 * Safar's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a trip shopper's journey (find a piece, which kind,
 * what is new, what is it like, what does each part of the trip need):
 *   1. hero          full: the camp photo edge to edge, the headline centred over it with a search box for gear
 *   2. collections   every category on a square tile, its name on a card (4 across, 2 on a phone)
 *   3. products      the four newest (journey: newest), kit grid, the name over the photo
 *   4. story         the specs story beside the lake photo (photo-led break)
 *   5. products-category-carousel   the store's 1st category, priciest first (library)
 *   6. trips         what each part of the trip needs, three photo columns (the trade's own section; photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. promises      four promises before you order
 *   9. newsletter    a short letter for new gear, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, promisesBinds,
  storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroFull } from "../kit/sections/hero-full";
import { imageRows } from "../kit/sections/image-rows";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, SAFAR_KEY } from "./theme";

const section = kitSections(SAFAR_KEY);
const lib = themeLib(SAFAR_KEY, RADIUS);
const SHOP = "/products";
const TRIP_PARTS = [0, 1, 2];

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, align: "center", height: "banner", search: true }),
  // Every category: the demo store has eight.
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "square", label: "card", categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "overlay", photo_ratio: "portrait" }),
  section("story", story({ mediaSide: "end" }), { link: "/about", media_side: "end", ratio: "landscape", tone: "shelf" }),
  // The store's 1st category, priciest first: in the demo store (camp) it opens with a tent neither grid shows.
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4, sort: "price-desc" }] }),
  section("trips", imageRows(), { layout: "columns", marker: "none", ratio: "portrait" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى من المتجر.", "More products from the shop.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("promises", promises(), { icon_1: "box", icon_2: "heart", icon_3: "shield", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "shelf" }),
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
 * - the hero's eyebrow and the category line are optional;
 * - the trip columns are the kit's features (a title, then three of a title,
 *   a line, a photo and its alt), each column hidden without its title.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  "trips.eyebrow": optional("features.eyebrow"),
  "trips.heading": "features.title",
  "trips.line": optional("features.line"),
  ...Object.fromEntries(TRIP_PARTS.flatMap((i) => [
    [`trips.item.${i}.image`, `photos.features.${i}`],
    [`trips.item.${i}.image_alt`, optional(`features.items.${i}.alt`)],
    [`trips.item.${i}.title`, `features.items.${i}.title`],
    [`trips.item.${i}.text`, `features.items.${i}.line`],
  ])),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
