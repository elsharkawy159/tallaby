/**
 * Nabd's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a sneaker shopper's journey (which style, what is new,
 * how does it look on the street, what comes with my order):
 *   1. hero          mosaic `bento`: the message, the pair large, the featured pair and its price, the size range on the brand tile
 *   2. collections   the styles in rings, one centred row from 700px (a swipe row on a phone)
 *   3. products      the four newest (journey: newest), kit grid, square plain cards, the styles as quick links
 *   4. story         the shop wall with the card over the photo's corner (photo-led break)
 *   5. products-category-carousel   the store's 2nd category, priciest first (library)
 *   6. lookbook      a photo wall of the range (the trade's own section; photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. promises      three or four promises in open columns
 *   9. newsletter    what the letters cover, the form beside it, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { galleryGrid } from "../kit/sections/gallery-grid";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, SPORTS_BOLD_KEY } from "./theme";

const section = kitSections(SPORTS_BOLD_KEY);
const lib = themeLib(SPORTS_BOLD_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"));
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "bento", link: SHOP }),
  section("collections", collectionGrid({ layout: "rail", shape: "ring", count: 8 }), { link: SHOP, align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", photo_ratio: "square", links: "categories", links_style: "chips" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "overlap" }),
  // The store's 2nd category, priciest first: in the sneakers pack (running) it opens with a pair neither grid shows.
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 4, sort: "price-desc" }] }),
  section("lookbook", galleryGrid(), { layout: "bento", gap: "tight", corners: "soft" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى من المتجر.", "More products from the shop.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("promises", features(), { layout: "columns", marker: "check", align: "center" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "shelf" }),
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
 * - the bento's photo is the tall crop (the wide one when a content has
 *   none); its brand tile is the size range (`hero.badges.1`) with the pack's
 *   line under it (`custom.hero-sizes-line`, else `hero.badges.0`), hidden
 *   without the range;
 * - the category line is optional;
 * - the photo wall reads the pack's own wall photos (`photos.custom.lookbook-N`),
 *   else the kit's (`photos.lookbook`, derived from the tiles and the story);
 * - the sign-up lists the pack's newsletter topics.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": firstOf("photos.hero.tall", "photos.hero.wide"),
  "hero.image_alt": "hero.alt",
  "hero.note_value": optional("hero.badges.1"),
  "hero.note_line": optional(firstOf("custom.hero-sizes-line", "hero.badges.0")),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  "lookbook.heading": "lookbook.line",
  "lookbook.handle": "lookbook.handle",
  ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`lookbook.photo.${i}.image`, firstOf(`photos.custom.lookbook-${i + 1}`, `photos.lookbook.${i}`)])),
  "promises.heading": "promises.title",
  "promises.line": optional("promises.line"),
  ...Object.fromEntries([0, 1, 2, 3].flatMap((i) => [[`promises.feature.${i}.title`, `trust.${i}.title`], [`promises.feature.${i}.line`, `trust.${i}.line`]])),
  ...newsletterBinds(),
  "newsletter.eyebrow": optional("newsletter.eyebrow"),
  ...Object.fromEntries([0, 1, 2, 3].map((i) => [`newsletter.topic.${i}.label`, optional(`newsletter.interests.${i}`)])),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
