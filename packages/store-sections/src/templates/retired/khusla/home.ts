/**
 * Khusla's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the copy
 * lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a hair care shopper's walk (what kind of product, what
 * just arrived, the routine and where each step lives, one kind in full, the
 * oils, more new products, news by letter):
 *   1. hero          mosaic `ticket`: the tile-ledge photo with a paper ticket on its foot, two mood photos beside it
 *   2. collections   the six kinds as a bento (the first one large), each name on a paper tag over its photo
 *   3. products      the four newest (journey), kit grid, framed white cards, tall bottles whole on the 3:4 stage
 *   4. routine       THE ROUTINE, the signature (sections/routine.ts): wash, condition, mask, style on the lacquer band,
 *                    each step a texture photo and a link to its category; hair-type chips when the seller picks them
 *   5. products-category-carousel   the store's 4th category (styling), three across (library)
 *   6. banner        the heading, then the wide glass-shelf photo, on the mist band (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   8. newsletter    a big headline over a ruled row on the page, last; the tile footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts); the routine's heading rises word by word.
 * No React here.
 */
import { L } from "../../../designs/_kit";
import type { LiquidPage } from "../../_liquid";
import { KIT_COUNTS } from "../../editions/kit";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../../kit/bind";
import { kitSections } from "../../kit/compose";
import { aboutPage } from "../../kit/sections/about-page";
import { collectionGrid } from "../../kit/sections/collection-grid";
import { contactPage } from "../../kit/sections/contact-page";
import { faqPage } from "../../kit/sections/faq-page";
import { headerSection } from "../../kit/sections/header";
import { heroMosaic } from "../../kit/sections/hero-mosaic";
import { newsletter } from "../../kit/sections/newsletter";
import { productsGrid } from "../../kit/sections/products-grid";
import { story } from "../../kit/sections/story";
import { themeLib, type ThemeSection } from "../../kit/theme";
import { tileFooter } from "./sections/footer";
import { ROUTINE_STEPS, routine } from "./sections/routine";
import { KHUSLA_KEY, RADIUS } from "./theme";

const section = kitSections(KHUSLA_KEY);
const lib = themeLib(KHUSLA_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("bar"));
/** The theme's own footer: a strip of glazed tile over the brand colour (`sections/footer.ts`). */
export const FOOTER = tileFooter();

/** The hero's side photos: two quiet mood photos, no captions or links (the ticket's button is the way on). */
export const HERO_TILES = 2;

export const HOME: readonly ThemeSection[] = [
  // One big photo with the message on a paper ticket at its foot; the two mood photos stack beside it on a computer.
  section("hero", heroMosaic(), { layout: "ticket", numbered: false, link: NEW }),
  // Six kinds as a bento: the first tile two by two, three across on a computer, the names on paper tags.
  section("collections", collectionGrid({ columns: 3 }), { link: SHOP, layout: "bento", columns: 3, shape: "square", label: "on", categories: { source: "all", limit: 6 } }),
  // Its items and link follow the journey (`primary` in index.ts). Framed white cards on the 3:4 stage (theme.ts).
  section("products", productsGrid(), { card_style: "framed", photo_ratio: "stage" }),
  // The signature: its step categories are the store's first four (the section's default list); the copy from the content.
  section("routine", routine(), { tone: "brand", motion_entrance: "words" }),
  // The store's 4th category (styling in the demo), three across: none of them is in either grid (the row rule). Never
  // past the 4th: a store with fewer categories would get an empty row.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "wide", tone: "shelf", button_style: "link" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("منتجات أخرى وصلت حديثًا", "More new arrivals"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "page", frame: "ruled" }),
];

/** Generic shop words this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the mosaic hero: the kit hero slots, its main photo the wide one, its two
 *   `tile` blocks the theme's own mood photos (`photos.custom.hero-tile-N`,
 *   optional: a pack without them shows the big photo alone);
 * - the category line is optional;
 * - the routine is the kit's `features` group: its eyebrow, title and line,
 *   its four items as the four steps (optional, so a step a pack lacks hides)
 *   and the four features photos as the steps' photos (a pack without them
 *   gets its tiles, the categories' own photos); the word before each
 *   category name and the chips' heading are the theme's own `custom` slots;
 * - the banner's eyebrow is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  ...Object.fromEntries(
    range(HERO_TILES).flatMap((i) => [
      [`hero.tile.${i}.image`, optional(`photos.custom.hero-tile-${i + 1}`)],
      [`hero.tile.${i}.image_alt`, optional(`custom.hero-tile-${i + 1}-alt`)],
    ]),
  ),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "routine.eyebrow": optional("features.eyebrow"),
  "routine.heading": "features.title",
  "routine.line": optional("features.line"),
  ...Object.fromEntries(
    range(Math.min(ROUTINE_STEPS, KIT_COUNTS.features)).flatMap((i) => [
      [`routine.step_${i + 1}_title`, optional(`features.items.${i}.title`)],
      [`routine.step_${i + 1}_line`, optional(`features.items.${i}.line`)],
      [`routine.step_${i + 1}_image`, optional(`photos.features.${i}`)],
    ]),
  ),
  "routine.cta": optional("custom.routine-cta"),
  "routine.types_heading": optional("custom.types-title"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
