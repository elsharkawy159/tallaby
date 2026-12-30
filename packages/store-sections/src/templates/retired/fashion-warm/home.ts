/**
 * Nawl's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a slow clothing shopper's journey (what is it, which
 * kind, what do people order, how is it chosen):
 *   1. hero          split on a linen panel: the hanger rail at the start, the words beside it
 *   2. collections   category cards, three across, the name and piece count on a paper label
 *   3. products      the four most-ordered pieces (journey: best sellers), kit grid, centred cards
 *   4. making        how the pieces are chosen: three photos, three numbered steps (photo-led break)
 *   5. products-category-carousel   the store's 2nd category, a row of 4 (library)
 *   6. banner        a terracotta band with the season's photo (photo-led break)
 *   7. products-grid the library grid: the next eight best sellers, so none of the main grid's
 *   8. newsletter    a short letter; the one-line footer closes the page
 * No React here.
 */
import { L } from "../../../designs/_kit";
import type { LiquidPage } from "../../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, type Bind,
} from "../../kit/bind";
import { kitSections } from "../../kit/compose";
import { aboutPage } from "../../kit/sections/about-page";
import { collectionGrid } from "../../kit/sections/collection-grid";
import { contactPage } from "../../kit/sections/contact-page";
import { faqPage } from "../../kit/sections/faq-page";
import { footerSection } from "../../kit/sections/footer";
import { headerSection } from "../../kit/sections/header";
import { heroSplit } from "../../kit/sections/hero-split";
import { imageRows } from "../../kit/sections/image-rows";
import { newsletter } from "../../kit/sections/newsletter";
import { productsGrid } from "../../kit/sections/products-grid";
import { story } from "../../kit/sections/story";
import { themeLib, type ThemeSection } from "../../kit/theme";
import { FASHION_WARM_KEY, RADIUS } from "./theme";

const section = kitSections(FASHION_WARM_KEY);
const lib = themeLib(FASHION_WARM_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "start" }), { link: SHOP, frame: "panel", tone: "shelf", accent_shape: true }),
  section("collections", collectionGrid({ columns: 3, label: "card", shape: "landscape" }), { link: SHOP, show_count: true }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "centered" }),
  section("making", imageRows(), { layout: "columns", marker: "step", ratio: "portrait" }),
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 4 }], nodes: { "صورة البطاقة": { style: { aspectRatio: "portrait" } } } }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "wide", tone: "brand" }),
  // The next eight best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 8 }],
    text: { "وصل حديثًا": L("قطع مطلوبة أخرى", "More favourites"), "أحدث المنتجات في المتجر.": L("قطع أخرى يختارها العملاء.", "More pieces customers choose.") },
    nodes: { "صورة البطاقة": { style: { aspectRatio: "portrait" } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "shelf" }),
];

/** Generic shop words this theme writes itself: they name no trade. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("حكايتنا", "Our story"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const STEPS = [0, 1, 2];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero has no phone crop; its eyebrow is optional;
 * - the category line and the main grid's line are optional;
 * - the photo essay is the kit's `features` (a title, then three items with a
 *   photo each from `photos.features`); everything but the title optional;
 * - the banner's eyebrow and button are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "making.eyebrow": optional("features.eyebrow"),
  "making.heading": "features.title",
  "making.line": optional("features.line"),
  ...Object.fromEntries(
    STEPS.flatMap((i) => [
      [`making.item.${i}.image`, optional(`photos.features.${i}`)],
      [`making.item.${i}.image_alt`, optional(`features.items.${i}.alt`)],
      [`making.item.${i}.title`, optional(`features.items.${i}.title`)],
      [`making.item.${i}.text`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.button": optional("banner.cta"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
