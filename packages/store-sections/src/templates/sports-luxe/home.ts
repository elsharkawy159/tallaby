/**
 * Madar's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a training-wear shopper's journey (which kind, what
 * is new, which fabric does what):
 *   1. hero          full, on a rounded panel: the knit in close-up, the words at the start
 *   2. collections   four tall tiles, the name and its number of pieces on a ruled line
 *   3. products      the four newest pieces (journey), kit grid, the categories as chips over them
 *   4. fabrics       the fabric guide: three rows, a close-up beside each fabric's name and what it does (photo-led break)
 *   5. products-category-carousel   the store's 2nd category, a row of 4 (library)
 *   6. story         the story in a round photo (photo-led break)
 *   7. products-grid the library grid: the next eight newest pieces, so none of the main grid's
 *   8. features      four promises in hairline cells
 *   9. newsletter    beside a photo; the cobalt brand footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds,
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
import { heroFull } from "../kit/sections/hero-full";
import { imageRows } from "../kit/sections/image-rows";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, SPORTS_LUXE_KEY } from "./theme";

const section = kitSections(SPORTS_LUXE_KEY);
const lib = themeLib(SPORTS_LUXE_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("brand");

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, align: "start", height: "screen", frame: "panel" }),
  section("collections", collectionGrid({ columns: 4, label: "row" }), { link: SHOP, shape: "tall", show_count: true }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", links: "categories", links_style: "chips" }),
  section("fabrics", imageRows(), { layout: "rows", marker: "none", ratio: "landscape", tone: "shelf" }),
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 4 }] }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "circle" }),
  // The next eight newest pieces: never one of the main grid's four while it shows the newest. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 8 }],
    text: { "وصل حديثًا": L("المزيد من الجديد", "More new in"), "أحدث المنتجات في المتجر.": L("قطع أخرى وصلت حديثًا.", "More pieces that just arrived.") },
  }),
  section("features", features(), { layout: "ruled", marker: "none", rules: true }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "photo" }),
];

/** Generic shop words this theme writes itself: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero's eyebrow, the category line and the main grid's eyebrow are optional;
 * - the fabric guide is the kit's `features` (a title, then three items with a
 *   close-up each from `photos.features`); everything but the title optional;
 * - the promises are `trust`, under the promises title (optional);
 * - the sign-up's photo is the pack's own (`photos.custom.newsletter`), else
 *   the banner photo; its eyebrow, note and alt are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.eyebrow": optional("products.primary.eyebrow"),
  "fabrics.eyebrow": optional("features.eyebrow"),
  "fabrics.heading": "features.title",
  "fabrics.line": optional("features.line"),
  ...Object.fromEntries(
    range(3).flatMap((i) => [
      [`fabrics.item.${i}.image`, optional(`photos.features.${i}`)],
      [`fabrics.item.${i}.image_alt`, optional(`features.items.${i}.alt`)],
      [`fabrics.item.${i}.title`, optional(`features.items.${i}.title`)],
      [`fabrics.item.${i}.text`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...storyBinds(),
  "features.heading": optional("promises.title"),
  ...Object.fromEntries(range(KIT_COUNTS.trust).flatMap((i) => [[`features.feature.${i}.title`, `trust.${i}.title`], [`features.feature.${i}.line`, `trust.${i}.line`]])),
  ...newsletterBinds(),
  "newsletter.eyebrow": optional("newsletter.eyebrow"),
  "newsletter.note": optional("newsletter.note"),
  "newsletter.image": optional(firstOf("photos.custom.newsletter", "photos.banner")),
  "newsletter.image_alt": optional(firstOf("custom.newsletter-alt", "banner.alt")),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
