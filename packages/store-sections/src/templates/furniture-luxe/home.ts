/**
 * Marmar's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a furniture buyer's journey (which room, what do
 * people order, who makes it, what else for that room):
 *   1. hero          full, most of the screen: one room edge to edge, the words at the start
 *   2. collections   the rooms on tall tiles, the name fading in over each photo
 *   3. products      the four most ordered pieces (journey: best sellers), kit grid, plain cards, "view all" under them
 *   4. story         the showroom story, its photo overlapping the words (photo-led break)
 *   5. products-category-carousel   the store's 2nd category (library)
 *   6. rooms         the pack's four points (one per room), ruled and numbered
 *   7. banner        the pack's wide banner photo on the shelf (photo-led break)
 *   8. products-grid the library grid: the next four best sellers, none of the main grid's
 *   9. newsletter    a letter on the shelf, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds,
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
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { FURNITURE_LUXE_KEY, RADIUS } from "./theme";

const section = kitSections(FURNITURE_LUXE_KEY);
const lib = themeLib(FURNITURE_LUXE_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, align: "start", height: "screen", tone: "dark" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "tall", label: "fade" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", all_position: "foot" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "overlap" }),
  // The store's 2nd category: in the furniture pack (the bedroom) it opens with a piece the main grid does not show.
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 4 }] }),
  section("rooms", features(), { layout: "ruled", marker: "number", columns: 4, rules: true }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "wide", tone: "shelf" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("قطع أخرى يختارها العملاء.", "More pieces customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "shelf" }),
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
 * - the hero shows the content's eyebrow over the heading, when it has one;
 * - the category line is optional;
 * - the rooms are the kit's four features, their eyebrow and line optional;
 * - the banner's eyebrow is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  "rooms.eyebrow": optional("features.eyebrow"),
  "rooms.heading": "features.title",
  "rooms.line": optional("features.line"),
  ...Object.fromEntries(PLACES.flatMap((i) => [[`rooms.feature.${i}.title`, `features.items.${i}.title`], [`rooms.feature.${i}.line`, `features.items.${i}.line`]])),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
