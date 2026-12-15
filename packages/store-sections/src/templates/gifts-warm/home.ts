/**
 * Sabat's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a gift shopper's journey (what is on the table, which
 * kind, what others pick, what the pieces are, one kind in depth, what to
 * check, more of the shop):
 *   1. hero          split: the words on the kraft shelf panel, the candles photo at the end
 *   2. collections   every category as a square card with its count (a swipe row on a phone)
 *   3. products      the four most ordered (journey: best sellers), shelf cards
 *   4. story         the candle beside the range's words (photo-led break)
 *   5. products-category-carousel   the store's 2nd category, a row of 4 (library)
 *   6. kinds         what every piece's page lists, in ruled cells
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a sign-up beside dried bouquets, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds, type Bind,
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
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { GIFTS_WARM_KEY, RADIUS } from "./theme";

const section = kitSections(GIFTS_WARM_KEY);
const lib = themeLib(GIFTS_WARM_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, media_side: "end", frame: "panel", tone: "shelf" }),
  // Every category of the shop (Sabat has seven): four across on a computer, a swipe row on a phone.
  section("collections", collectionGrid({ columns: 4, count: 8 }), { link: SHOP, layout: "grid-rail", shape: "square", show_count: true }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "shelf", photo_ratio: "square" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", media_side: "start", ratio: "portrait", button_style: "link" }),
  // The store's 2nd category, so the row is not the 1st category the main grid may lead with.
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 4 }] }),
  section("kinds", features(), { layout: "ruled", marker: "icon", icon_style: "square" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("قطع أخرى يختارها العملاء.", "More pieces customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "photo", tone: "shelf", media_side: "end" }),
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
 * - the story's eyebrow and button are optional;
 * - the kinds are the kit's `features` (a title, then four items of a title
 *   and a line); everything but the title optional;
 * - the sign-up's photo is the banner photo, with its description.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  "story.button": optional("story.cta"),
  "kinds.eyebrow": optional("features.eyebrow"),
  "kinds.heading": "features.title",
  "kinds.line": optional("features.line"),
  ...Object.fromEntries(
    range(4).flatMap((i) => [
      [`kinds.feature.${i}.title`, optional(`features.items.${i}.title`)],
      [`kinds.feature.${i}.line`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...newsletterBinds(),
  "newsletter.image": optional("photos.banner"),
  "newsletter.image_alt": optional("banner.alt"),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
