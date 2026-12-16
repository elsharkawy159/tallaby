/**
 * Duha's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, lists, colours, the form kind): the
 * copy lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a home-wear shopper's walk from a phone (what is here,
 * which kind of set, what is new, which fabric, the fabrics up close, the
 * kids' row, the colours, what people choose, keep in touch):
 *   1. hero          THE MORNING HERO (bespoke `sections/morning.ts`): the words centred on the linen band under two
 *                    shafts of window light, then the photo in an arched window frame; the photo drifts on scroll
 *   2. collections   the four kinds as tinted panels, the name and a small "Shop" at the start, the photo at the end
 *   3. products      the newest four, kit grid, centred names under tall 3:4 photos, on the linen band
 *   4. fabrics       SHOP BY FABRIC (bespoke `sections/fabrics.ts`, the signature): cotton, satin, jersey and flannel as
 *                    drawn texture tiles with paper hang tags, each searching the shop for its fabric
 *   5. story         the satin set and the robe rising from a linen panel (photo-led break)
 *   6. products-category-carousel   the store's 4th category, three products (library)
 *   7. banner        the oak dresser under the window, wide, the words under it (photo-led break)
 *   8. products-grid the library grid: the four most ordered, none of the main grid's
 *   9. newsletter    a letter on the light brand colour, last; the piped footer closes the page
 * No promises section: the FAQ answers the practical questions, and the page stays short on a phone.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  storyBinds, type Bind,
} from "../kit/bind";
import { kitSections, type KitBlock } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { headerSection } from "../kit/sections/header";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { fabricTiles } from "./sections/fabrics";
import { morningHero } from "./sections/morning";
import { pipingFooter } from "./sections/piping";
import { DUHA_KEY, RADIUS } from "./theme";

const section = kitSections(DUHA_KEY);
const lib = themeLib(DUHA_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
/** The theme's own footer: the linen colour under a piped edge in the brand colour (`sections/piping.ts`). */
export const FOOTER = pipingFooter();

/**
 * The fabric tiles, in the order a home-wear shopper asks about them: the drawn texture, the cloth's colour and the
 * fabric's name. Each searches the shop for its Arabic name (a store's product names carry their fabric; the seller
 * can point a tile anywhere). Fabric names are true of any clothing shop, so they stay with every pack (`NEUTRAL`).
 */
export const FABRICS: readonly { pattern: string; color: string; name: { ar: string; en: string } }[] = [
  { pattern: "weave", color: "#dfe7f1", name: L("قطن", "Cotton") },
  { pattern: "satin", color: "#8a5a8e", name: L("ساتان", "Satin") },
  { pattern: "rib", color: "#d3dccb", name: L("تريكو", "Jersey") },
  { pattern: "check", color: "#e9c77b", name: L("كستور", "Flannel") },
];

const fabricBlocks: readonly KitBlock[] = FABRICS.map(({ pattern, color, name }) => ({
  type: "fabric",
  settings: { pattern, color, name, link: `${SHOP}?search=${encodeURIComponent(name.ar)}` },
}));

/**
 * Motion: the theme's level is `refined` (index.ts; `MOTION_LEVEL_RULES` sets every kit body section this file leaves
 * alone: the hero's photo drifts with its words on screen at load, the story and the banner unmask and drift, the
 * newsletter unmasks, the rest blurs in). One section sets its own: the fabric tiles rise in, one after another.
 */
export const HOME: readonly ThemeSection[] = [
  section("hero", morningHero(), { link: SHOP, link2: NEW, button2_style: "quiet", light: "on" }),
  section("collections", collectionGrid({ columns: 4, layout: "panels" }), { link: SHOP, layout: "panels", shape: "square", align: "start", categories: { source: "all", limit: 4 } }),
  // Its items and link follow the journey (`primary` in index.ts): the newest four, centred names under tall photos.
  section("products", productsGrid(), { card_style: "centered", photo_ratio: "portrait", tone: "shelf", align: "center", all_position: "foot" }),
  section("fabrics", fabricTiles(), { link: SHOP, tags: "show", motion_entrance: "rise" }, fabricBlocks),
  section("story", story({ mediaSide: "end" }), { link: SHOP, layout: "inset", media_side: "end", tone: "shelf", button_style: "outline" }),
  // The store's 4th category, three across (the row rule: every demo category holds three products). In the demo it
  // holds none of the main grid's or the library grid's products.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "start" }), { link: SHOP, layout: "wide", tone: "page", button_style: "link" }),
  // The four most ordered: never one of the main grid's newest four in the demo. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", limit: 4 }],
    text: { "وصل حديثًا": L("الأكثر طلبًا", "Most ordered"), "أحدث المنتجات في المتجر.": L("القطع التي يختارها العملاء أكثر.", "The pieces customers choose most.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "tint" }),
];

/** Words this theme writes itself that name no trade, so they stay with every pack: shop labels and fabric names. */
export const NEUTRAL: readonly string[] = [
  "products-grid.text.وصل حديثًا",
  "products-grid.text.أحدث المنتجات في المتجر.",
  ...FABRICS.map((_, i) => `fabrics.fabric.${i}.name`),
];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero takes the content's eyebrow and its second link's text (`custom.hero-new`, to the newest pieces) when
 *   it has them, and the tall phone crop;
 * - the category line and the small "Shop" under each panel are optional;
 * - the fabric section reads the theme's own `custom.fabrics-*` slots, all optional (without them it keeps its own
 *   "Shop by fabric" heading);
 * - the wide dresser photo is the kit's banner (a `story`), its eyebrow optional;
 * - the About photo is the content's own (`photos.about`), else the story's.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.button2": optional("custom.hero-new"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  "collections.cta": optional("custom.categories-cta"),
  ...productsBinds(),
  "fabrics.heading": optional("custom.fabrics-title"),
  "fabrics.line": optional("custom.fabrics-line"),
  ...storyBinds(),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
