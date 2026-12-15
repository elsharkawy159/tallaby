/**
 * Karat's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a glasses buyer's journey (which kind, what is new,
 * how they look, how they fit):
 *   1. hero          editorial `poster`: a wide photo of the frames, a round sticker on its edge, the heading set huge under it
 *   2. collections   the kinds of glasses as round lenses in one row (a swipe row on a phone)
 *   3. products      the four newest pairs (journey: newest), kit grid, framed paper cards
 *   4. gallery       a photo wall of frames on coloured paper, the shop's handle (photo-led break)
 *   5. products-category-carousel   the store's 1st category (library)
 *   6. fit           the four numbers a buyer checks (lens, bridge, arm, lens type), numbered cards on the plum band (the trade's own section)
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    a big sign-up on the shelf, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  promisesBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionRail } from "../kit/sections/collection-rail";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { galleryGrid } from "../kit/sections/gallery-grid";
import { headerSection } from "../kit/sections/header";
import { heroEditorial } from "../kit/sections/hero-editorial";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { themeLib, type ThemeSection } from "../kit/theme";
import { KARAT_KEY, RADIUS } from "./theme";

const section = kitSections(KARAT_KEY);
const lib = themeLib(KARAT_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "poster", tone: "page" }),
  section("collections", collectionRail(), { link: SHOP, align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "framed", align: "center" }),
  section("gallery", galleryGrid(), { layout: "mosaic", corners: "round", gap: "normal", network: "instagram", align: "center" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("fit", features(), { layout: "cards", marker: "number", tone: "brand", align: "center", columns: 4 }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى من التشكيلة.", "More from the range.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("promises", promises(), { icon_1: "shield", icon_2: "heart", icon_3: "box", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "shelf" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const PLACES = [0, 1, 2, 3];
const WALL = [1, 2, 3, 4];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the poster shows the content's eyebrow, and its round sticker reads the
 *   hero's three short tags (the glasses pack: "From 260 EGP"); without them it hides;
 * - the category line is optional;
 * - the photo wall is the content's lookbook photos (the first falls back to the story photo), its line and handle optional;
 * - the fit section is the kit's four features.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": "hero.eyebrow",
  "hero.sticker_top": optional("hero.badges.0"),
  "hero.sticker_big": optional("hero.badges.1"),
  "hero.sticker_bottom": optional("hero.badges.2"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "gallery.heading": optional("lookbook.line"),
  "gallery.handle": optional("lookbook.handle"),
  "gallery.photo.0.image": firstOf("photos.lookbook.0", "photos.story"),
  ...Object.fromEntries(WALL.map((i) => [`gallery.photo.${i}.image`, optional(`photos.lookbook.${i}`)])),
  "fit.eyebrow": optional("features.eyebrow"),
  "fit.heading": "features.title",
  "fit.line": optional("features.line"),
  ...Object.fromEntries(PLACES.flatMap((i) => [[`fit.feature.${i}.title`, `features.items.${i}.title`], [`fit.feature.${i}.line`, `features.items.${i}.line`]])),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
