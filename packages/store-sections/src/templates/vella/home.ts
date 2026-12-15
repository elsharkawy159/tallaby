/**
 * Vella's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a clothing shopper's journey (what is new, which
 * kind, what is in it):
 *   1. hero          full: one photo edge to edge, the words centred on it (a tall crop on a phone)
 *   2. collections   four tall photo tiles, a "Shop now" link under each (2 across on a phone)
 *   3. products      the four newest pieces (journey), kit grid, plain cards
 *   4. banner        a black wide band: the banner photo beside its words (photo-led break)
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. marquee       the shop's three product words, big, moving slowly
 *   7. story         the fabric story, photo overlapping the words (photo-led break)
 *   8. products-grid the library grid: the next eight newest pieces, so none of the main grid's
 *   9. newsletter    on the black band; the black brand footer closes the page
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
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroFull } from "../kit/sections/hero-full";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { textMarquee } from "../kit/sections/text-marquee";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, VELLA_KEY } from "./theme";

const section = kitSections(VELLA_KEY);
const lib = themeLib(VELLA_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, align: "center", height: "screen" }),
  // Under each tile a generic "Shop now" (`NEUTRAL`).
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "tall", cta: L("تسوّق الآن", "Shop now") }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", photo_ratio: "portrait" }),
  section("banner", story({ mediaSide: "end" }), { link: NEW, layout: "wide", tone: "brand" }),
  lib("products-category-carousel", { lists: [undefined, { categoryIndex: 1, limit: 4 }], nodes: { "صورة البطاقة": { style: { aspectRatio: "portrait" } } } }),
  section("marquee", textMarquee(), { size: "huge", tone: "page", separator: "star" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "overlap" }),
  // The next eight newest pieces: never one of the main grid's four while it shows the newest. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 8 }],
    text: { "وصل حديثًا": L("المزيد من الجديد", "More new in"), "أحدث المنتجات في المتجر.": L("قطع أخرى وصلت حديثًا.", "More pieces that just arrived.") },
    nodes: { "صورة البطاقة": { style: { aspectRatio: "portrait" } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", tone: "brand" }),
];

/** Generic shop words this theme writes itself: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["collections.cta", "products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero's eyebrow and the category line are optional (the part hides);
 * - the banner's eyebrow and button are optional;
 * - the moving words are the hero's three tags (`hero.badges`), optional:
 *   without them the line is not drawn.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.button": optional("banner.cta"),
  "marquee.phrase.0.text": optional("hero.badges.0"),
  "marquee.phrase.1.text": optional("hero.badges.1"),
  "marquee.phrase.2.text": optional("hero.badges.2"),
  ...storyBinds(),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
