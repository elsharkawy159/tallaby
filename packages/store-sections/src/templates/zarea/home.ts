/**
 * Zarea's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a plant buyer's journey (which kind, what is new, how
 * do I care for it, where will it live):
 *   1. hero          mosaic `bento`: the message, a tall plant photo, the featured plant and a note on the leaf-green tile
 *   2. collections   the categories as ringed round tiles in a row, centred
 *   3. products      the four newest plants (journey: newest), kit grid, shelf cards
 *   4. care          care in four numbered steps over a wide photo (the trade's own section; photo-led break)
 *   5. products-category-carousel   the store's 1st category, three across (library)
 *   6. gallery       plant corners as instant prints at alternating heights (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    a big sign-up on the mint band, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, promisesBinds, stepsBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { galleryGrid } from "../kit/sections/gallery-grid";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { steps } from "../kit/sections/steps";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, ZAREA_KEY } from "./theme";

const section = kitSections(ZAREA_KEY);
const lib = themeLib(ZAREA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "bento", link: SHOP }),
  section("collections", collectionGrid({ layout: "rail", shape: "ring", count: 8 }), { link: SHOP, align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "shelf" }),
  section("care", steps()),
  // The store's 1st category, three across: the demo's indoor plants are three (one full row, kit README).
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("gallery", galleryGrid(), { layout: "grid", frame: "print", stagger: true, ratio: "portrait", gap: "normal", network: "none", align: "center" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى من المتجر.", "More products from the shop.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  // Product promises: nothing in them speaks of delivery, so no truck.
  section("promises", promises(), { icon_1: "heart", icon_2: "box", icon_3: "chat", icon_4: "shield" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "tint" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const PRINTS = [0, 1, 2, 3];

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the bento's photo is the hero's tall photo, else its wide one; its note
 *   on the leaf-green tile is the hero's first two badges (both optional);
 * - the category line is optional;
 * - care is the kit's steps (`features`), over the banner photo (optional);
 * - the prints are the lookbook photos, the first required (else the story's).
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": firstOf("photos.hero.tall", "photos.hero.wide"),
  "hero.image_alt": "hero.alt",
  "hero.note_value": optional("hero.badges.0"),
  "hero.note_line": optional("hero.badges.1"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...stepsBinds("care"),
  "care.image": optional("photos.banner"),
  "care.image_alt": optional("banner.alt"),
  "gallery.heading": "lookbook.line",
  "gallery.photo.0.image": firstOf("photos.lookbook.0", "photos.story"),
  ...Object.fromEntries(PRINTS.slice(1).map((i) => [`gallery.photo.${i}.image`, optional(`photos.lookbook.${i}`)])),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
