/**
 * Tiraz's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind, the dot
 * places on its own photo): the copy lives in `CONTENT` (demo.ts) and reaches
 * a section through `BIND`.
 *
 * Home, eight sections, a menswear shopper's walk (what kind of piece, what
 * just arrived, what it is like up close and which cut, one kind in full,
 * how pieces go together, more new pieces, news by letter):
 *   1. hero          editorial `below` on the olive band: the huge kufi title, the framed rail photo tucked under it
 *   2. collections   the four kinds as tall tiles, each name on a paper card
 *   3. products      the four newest (journey), kit grid, framed 3:4 cards, the categories as outlined chips
 *   4. fabric        FABRIC & FIT, the signature (sections/fabric-fit.ts): a shirt laid flat with numbered dots, the
 *                    notes as a legend beside it, three drawn cuts on the khaki band (photo-led break)
 *   5. products-category-carousel   the store's 4th category (trousers), three across (library)
 *   6. banner        the shelf of folded piles, wide, the words under it (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   8. newsletter    words beside the form on the olive band, last; the columns footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts).
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroEditorial } from "../kit/sections/hero-editorial";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { FABRIC_CUTS, FABRIC_NOTES, fabricFit } from "./sections/fabric-fit";
import { RADIUS, TIRAZ_KEY } from "./theme";

const section = kitSections(TIRAZ_KEY);
const lib = themeLib(TIRAZ_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

/**
 * Where the four dots sit on the theme's own flat-lay (`scene-story`: a white
 * Oxford shirt, collar at the top, cuffs at the bottom corners), in percent
 * from the photo's left and top: the collar, the front buttons, the right cuff
 * and the cloth of the front. Layout, not copy: a seller moves them with the photo.
 */
export const DOTS: readonly (readonly [x: number, y: number])[] = [
  [50, 13],
  [50, 41],
  [92, 91],
  [30, 60],
];

export const HOME: readonly ThemeSection[] = [
  // The title is the picture: very large on the olive band, the framed rail photo under it at the end.
  section("hero", heroEditorial(), { layout: "below", tone: "brand", link: NEW }),
  // Every kind of piece as a tall tile, its name on a paper card: 2 across on a phone, 4 from 1000px.
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "grid", columns: 4, shape: "portrait", label: "card", categories: { source: "all", limit: 4 } }),
  // Its items and link follow the journey (`primary` in index.ts). Framed cards on the 3:4 stone paper.
  section("products", productsGrid(), { card_style: "framed", photo_ratio: "portrait", links: "categories", links_style: "chips" }),
  // The signature: the dots' places on this theme's photo, the copy from the content.
  section("fabric", fabricFit(), {
    media_side: "start",
    ...Object.fromEntries(DOTS.flatMap(([x, y], i) => [[`note_${i + 1}_x`, x], [`note_${i + 1}_y`, y]])),
  }),
  // The store's 4th category (trousers in the demo), three across: none of them is in either grid (the row rule).
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "wide", ratio: "landscape", tone: "page", button_style: "outline" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("قطع أخرى وصلت حديثًا", "More new pieces"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "brand" }),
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
 * - the editorial hero shows one photo, the tall one (4:5, like its frame);
 * - the category line is optional;
 * - the fabric section is the kit's `features` group: its eyebrow, title and
 *   line, and its four items as the four dots' notes (all optional, so a dot
 *   with no item hides); its photo is the theme's own flat-lay
 *   (`photos.custom.fabric`), else the story photo; the fit guide reads the
 *   theme's own `custom.fit-*` slots, all optional (no cuts: no band);
 * - the banner's eyebrow is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.tall",
  "hero.image_alt": "hero.alt",
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "fabric.eyebrow": optional("features.eyebrow"),
  "fabric.heading": "features.title",
  "fabric.line": optional("features.line"),
  "fabric.image": firstOf("photos.custom.fabric", "photos.story"),
  "fabric.image_alt": firstOf("custom.fabric-alt", "story.alt"),
  ...Object.fromEntries(
    range(Math.min(FABRIC_NOTES, KIT_COUNTS.features)).flatMap((i) => [
      [`fabric.note_${i + 1}_title`, optional(`features.items.${i}.title`)],
      [`fabric.note_${i + 1}_text`, optional(`features.items.${i}.line`)],
    ]),
  ),
  "fabric.fit_heading": optional("custom.fit-title"),
  ...Object.fromEntries(
    range(FABRIC_CUTS).flatMap((i) => [
      [`fabric.fit_${i + 1}_title`, optional(`custom.fit-${i + 1}-title`)],
      [`fabric.fit_${i + 1}_line`, optional(`custom.fit-${i + 1}-line`)],
    ]),
  ),
  "fabric.fit_note": optional("custom.fit-note"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
