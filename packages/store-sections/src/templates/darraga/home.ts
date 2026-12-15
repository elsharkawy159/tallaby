/**
 * Darraga's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a city rider's journey (the bike, which kind, what
 * riders order, the shop, lights and gear, before the first ride):
 *   1. hero          split on the burnt orange: the words, two city bikes filling the other half
 *   2. collections   the categories as round photos in one row (a swipe row on a phone)
 *   3. products      the four most ordered (journey: best sellers), names over the photo
 *   4. banner        the shop floor overlapping its words (photo-led break)
 *   5. products-category-carousel   the store's 3rd category, a row of 4 (library)
 *   6. ride          what to have before the first ride, on square icon cards
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a big sign-up on the sage shelf, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionRail } from "../kit/sections/collection-rail";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { DARRAGA_KEY, RADIUS } from "./theme";

const section = kitSections(DARRAGA_KEY);
const lib = themeLib(DARRAGA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, media_side: "end", frame: "bleed", tone: "brand", image_shape: "fill" }),
  section("collections", collectionRail(), { link: SHOP, shape: "circle", align: "center", show_count: true }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "overlay", photo_ratio: "portrait" }),
  section("banner", story({ mediaSide: "start" }), { link: SHOP, layout: "overlap", media_side: "start", button_style: "outline" }),
  // The store's 3rd category, a row of 4.
  lib("products-category-carousel", { lists: [{ offset: 2 }, { categoryIndex: 3, limit: 4 }] }),
  section("ride", features(), { layout: "cards", marker: "icon", icon_style: "square", columns: 4 }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "shelf" }),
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
 * - the hero's eyebrow is optional;
 * - the category line and the main grid's line are optional;
 * - the banner's eyebrow and button are optional;
 * - the ride list is the kit's `features` (a title, then four items of a
 *   title and a line); everything but the title optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.button": optional("banner.cta"),
  "ride.eyebrow": optional("features.eyebrow"),
  "ride.heading": "features.title",
  "ride.line": optional("features.line"),
  ...Object.fromEntries(
    range(4).flatMap((i) => [
      [`ride.feature.${i}.title`, optional(`features.items.${i}.title`)],
      [`ride.feature.${i}.line`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
