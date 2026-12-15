/**
 * Shaza's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a perfume shopper's journey (for whom, what do people
 * order, what is in the bottle, what is new, what is in it):
 *   1. hero          full: the dark bottle photo edge to edge, the words at its start
 *   2. collections   portrait tiles named on a dark fade, in a sideways rail (five in one row on a computer)
 *   3. products      the four best sellers (journey), centred cards on the 3:4 packshot stage
 *   4. anatomy       one bottle beside its three numbered parts (photo-led break)
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. banner        the ingredients on the oxblood two-tone band (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. promises      four promises about the products, as icons
 *   9. newsletter    a card on the rose shelf, last; the ruled line footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, promisesBinds,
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
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { PERFUMES_BOLD_KEY, RADIUS } from "./theme";

const section = kitSections(PERFUMES_BOLD_KEY);
const lib = themeLib(PERFUMES_BOLD_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"));
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, align: "start", height: "screen", tone: "dark" }),
  section("collections", collectionGrid({ columns: 5 }), { link: SHOP, layout: "rail", shape: "portrait", label: "fade" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "centered", align: "center", photo_ratio: "stage" }),
  section("anatomy", features(), { layout: "photo", marker: "number", align: "start" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("banner", story({ mediaSide: "start" }), { link: "/about", layout: "two-tone", tone: "brand", media_side: "start" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("promises", promises(), { icon_1: "box", icon_2: "heart", icon_3: "shield", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", frame: "card", tone: "shelf" }),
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
 * - the hero's eyebrow is optional;
 * - the anatomy is the kit's features (a title, a line, its points) beside
 *   the story photo (the bottle); its eyebrow, line and points are optional,
 *   so a pack with three points shows three;
 * - the banner's eyebrow and button are optional;
 * - the promises' heading is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "anatomy.eyebrow": optional("features.eyebrow"),
  "anatomy.heading": "features.title",
  "anatomy.line": optional("features.line"),
  "anatomy.image": "photos.story",
  "anatomy.image_alt": "story.alt",
  ...Object.fromEntries([0, 1, 2, 3].flatMap((i) => [[`anatomy.feature.${i}.title`, optional(`features.items.${i}.title`)], [`anatomy.feature.${i}.line`, optional(`features.items.${i}.line`)]])),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.button": optional("banner.cta"),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
