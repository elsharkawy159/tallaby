/**
 * Wahag's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a gift buyer's journey (what is in the window, which
 * kind, what others pick, what to check, one kind in depth, the range, more
 * of the shop):
 *   1. hero          full, video: four candles burning behind the centred words (the poster on a phone or with reduced motion)
 *   2. collections   every category as a ruled row with its count, beside the first one's photo
 *   3. products      the four most ordered (journey: best sellers), quiet portrait cards
 *   4. details       what every product's page lists, in open numbered columns
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. story         the range's words on the charcoal panel, the candle jars rising out of it (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a ruled sign-up on the page, last
 * The video is the theme's own (a `video_url` setting; a photo slot cannot
 * hold it): Pexels 14898350, checked by eye 2026-10-28. No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroFull } from "../kit/sections/hero-full";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { pexelsVideo } from "../library-template";
import { themeLib, type ThemeSection } from "../kit/theme";
import { GIFTS_LUXE_KEY, RADIUS } from "./theme";

const section = kitSections(GIFTS_LUXE_KEY);
const lib = themeLib(GIFTS_LUXE_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";
const VIDEO = pexelsVideo(14898350, "14898350-hd_1920_1080_60fps.mp4");

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { media: "video", video: VIDEO, link: SHOP, link2: NEW, button2: L("وصل حديثًا", "New in"), button2_style: "outline", align: "center", height: "banner" }),
  // Every category of the shop (Wahag has seven), ruled rows in two columns beside the first one's photo.
  section("collections", collectionList(), { link: SHOP, style: "rows", lead: "photo", columns: 2, show_count: true, categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "plain", photo_ratio: "portrait", align: "center" }),
  section("details", features(), { layout: "columns", marker: "number", align: "center", rules: true }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "inset", tone: "brand", media_side: "end", button_style: "outline" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("قطع أخرى يختارها العملاء.", "More pieces customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", tone: "page", frame: "ruled" }),
];

/** Generic shop labels this theme writes itself: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["hero.button2", "products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the hero's photo is the video's poster (shown on a phone, before the
 *   video plays and with reduced motion), with no phone crop of its own; its
 *   eyebrow is optional;
 * - the category eyebrow and line and the main grid's line are optional;
 * - the details are the kit's `features` (a title, then four items of a title
 *   and a line); everything but the title optional;
 * - the story's eyebrow and button are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.eyebrow": optional("categories.eyebrow"),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "details.eyebrow": optional("features.eyebrow"),
  "details.heading": "features.title",
  "details.line": optional("features.line"),
  ...Object.fromEntries(
    range(4).flatMap((i) => [
      [`details.feature.${i}.title`, optional(`features.items.${i}.title`)],
      [`details.feature.${i}.line`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  "story.button": optional("story.cta"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
