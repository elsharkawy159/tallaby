/**
 * Mafrash's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a bedding shopper's journey (which piece, what is new,
 * which fabric, what goes with it):
 *   1. hero          split edge to edge: the folded sheets fill one half, the words on the soft band with the pack's tag
 *   2. collections   the categories as captioned portrait cards
 *   3. products      the four newest pieces (journey: newest), kit grid, framed centred cards
 *   4. fabrics       the pack's four points beside the banner photo, ticked, on the shelf (photo-led break)
 *   5. products-category-carousel   the store's 1st category (library)
 *   6. story         the fabric story, the photo beside the words (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    a split sign-up on the denim band, last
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
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { MAFRASH_KEY, RADIUS } from "./theme";

const section = kitSections(MAFRASH_KEY);
const lib = themeLib(MAFRASH_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "start" }), { link: SHOP, media_side: "start", frame: "bleed", tone: "shelf", image_shape: "fill", eyebrow_style: "badge" }),
  section("collections", collectionGrid({ columns: 4, label: "card", shape: "portrait" }), { link: SHOP }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "framed", align: "center" }),
  section("fabrics", features(), { layout: "photo", marker: "check", tone: "shelf", align: "start" }),
  // The store's 1st category, three across: a pack category holds three products (one full row, kit README).
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "split", ratio: "landscape", button_style: "link" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى من التشكيلة.", "More from the range.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  // Product promises: nothing in them speaks of delivery, so no truck.
  section("promises", promises(), { icon_1: "heart", icon_2: "box", icon_3: "shield", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "brand" }),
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
 * - the hero's badge is the content's eyebrow, when it has one;
 * - the category line and the products' line are optional;
 * - the fabrics are the kit's four features beside the banner photo, their eyebrow and line optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "fabrics.eyebrow": optional("features.eyebrow"),
  "fabrics.heading": "features.title",
  "fabrics.line": optional("features.line"),
  "fabrics.image": "photos.banner",
  "fabrics.image_alt": "banner.alt",
  ...Object.fromEntries(PLACES.flatMap((i) => [[`fabrics.feature.${i}.title`, `features.items.${i}.title`], [`fabrics.feature.${i}.line`, `features.items.${i}.line`]])),
  ...storyBinds(),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
