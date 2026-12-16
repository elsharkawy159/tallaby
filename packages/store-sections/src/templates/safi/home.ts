/**
 * Safi's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a shopper choosing a water filter or the right spare
 * part (what is here, which kind, what do people choose, the spare parts,
 * more to choose from, what to expect):
 *   1. hero          split, the still glass of water in a rounded panel on the pale water-blue band, photo at the end (the signature)
 *   2. collections   the categories as a photo grid in 3:4 frames, 4 across (2 on a phone), names under the photos
 *   3. products      the four most chosen (journey: best sellers), kit grid, plain cards, underlined links to the categories
 *   4. banner        the counter: a card over a wide photo of jug and carafe, on the soft band (photo-led break)
 *   5. products-category-carousel   the store's 4th category (spare cartridges in the demo), three across (library)
 *   6. story         the shop, its shelves in a tall frame at the start (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, so none of the main grid's (2 across on a tablet)
 *   8. promises      four promises about the products and the catalogue only (no health or performance claim)
 *   9. newsletter    light, last; the one-line footer closes the page
 * Motion: the theme's `calm` level (index.ts): every kit body section rises once into view, nothing moves on scroll.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  promisesBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, SAFI_KEY } from "./theme";

const section = kitSections(SAFI_KEY);
const lib = themeLib(SAFI_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  // The still glass: a rounded panel on the soft band, the photo filling its half at the end; on a phone the words come
  // first. One portrait photo on every screen (no phone crop).
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, media_side: "end", frame: "panel", tone: "shelf", image_shape: "fill" }),
  // 3:4 frames, the tiles' own ratio: the kit gives the last tile `cg__item--fill` even when the row is full, and that
  // tile's frame then takes its photo's own ratio (`aspect-ratio: auto`), so any other shape draws it taller than the rest.
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "portrait", label: "below" }),
  // Its items and link follow the journey (`primary` in index.ts). Plain cards on the white product stage, the store's
  // categories as underlined quick links over them (jugs, tap filters, systems, cartridges).
  section("products", productsGrid(), { card_style: "plain", links: "categories", links_style: "underline" }),
  // The counter: a card over the wide photo, on the soft band.
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "overlap", section_tone: "alt" }),
  // The store's 4th category (the spare cartridges in the demo), priciest first, three across (every category holds
  // three products; the row rule).
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3, sort: "price-desc" }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("story", story({ mediaSide: "start" }), { link: "/about", media_side: "start", layout: "split", ratio: "portrait", button_style: "outline" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  // 2 across on a tablet (two rows of 2, never 3 + 1).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  // Product promises: nothing here speaks of delivery, so no truck.
  section("promises", promises(), { icon_1: "box", icon_2: "shield", icon_3: "heart", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "tint" }),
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
 * - the hero's half is a tall frame, so it takes the content's tall photo on every screen (no phone crop), and shows
 *   the content's eyebrow over the heading when it has one;
 * - the category line is optional (the part hides);
 * - the counter band is the kit's banner (a `story`), its eyebrow optional;
 * - the promises heading is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.image": "photos.hero.tall",
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...storyBinds(),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
