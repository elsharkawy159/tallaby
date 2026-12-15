/**
 * Farfoosh's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a bright toy and craft shop (what is new, which kind,
 * what others pick, the shop, more of the first kind):
 *   1. hero          mosaic `collage`: the wooden rainbow large, two framed photos with captions
 *   2. collections   the categories as tall photos with the names on them (a swipe row on a phone)
 *   3. products      the four most ordered (journey: best sellers), plain cards, category links over them
 *   4. story         the playroom in a circle beside its words (photo-led break)
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. marquee       the kinds in huge moving words on the cobalt band
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a slim sign-up strip on the shelf, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { textMarquee } from "../kit/sections/text-marquee";
import { themeLib, type ThemeSection } from "../kit/theme";
import { KIDS_BOLD_KEY, RADIUS } from "./theme";

const section = kitSections(KIDS_BOLD_KEY);
const lib = themeLib(KIDS_BOLD_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "collage", link: "/products?sort=newest", numbered: false }),
  // Every category of the shop (Farfoosh has six), in one row on a computer.
  section("collections", collectionGrid({ columns: 6 }), { link: SHOP, layout: "grid-rail", shape: "portrait", label: "on" }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "plain", links: "categories", links_style: "underline" }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "circle", media_side: "end" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("marquee", textMarquee(), { size: "huge", tone: "brand", separator: "dot" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "shelf" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the collage: the hero photo large, the two slides' photos as its small
 *   frames, each captioned with its slide's title (optional: a frame without
 *   its photo is dropped);
 * - the category line and the main grid's line are optional;
 * - the story's eyebrow and button are optional;
 * - the moving words are the hero's three tags (optional).
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  ...Object.fromEntries([0, 1].flatMap((i) => [[`hero.tile.${i}.image`, optional(`photos.slides.${i}`)], [`hero.tile.${i}.image_alt`, optional(`slides.${i}.alt`)], [`hero.tile.${i}.caption`, optional(`slides.${i}.title`)]])),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  "story.button": optional("story.cta"),
  ...Object.fromEntries([0, 1, 2].map((i) => [`marquee.phrase.${i}.text`, optional(`hero.badges.${i}`)])),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
