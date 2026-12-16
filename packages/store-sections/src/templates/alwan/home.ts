/**
 * Alwan's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, lists, the form kind): the copy lives
 * in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, an art shopper's walk (what does the shop carry,
 * which kind of supply, what do people order, what the shop is about, one
 * kind in full, the colours, more to choose from, keep in touch):
 *   1. hero          editorial `beside`: the trade's name huge in the Ruqaa script beside the photo of one cobalt
 *                    brushstroke (the signature); the 4:5 photo is the content's tall one on every screen
 *   2. collections   the categories four across, portrait tiles, names under the photos
 *   3. products      the four most ordered (journey: best sellers), `centered` cards on the white stage
 *   4. story         the easel in the studio corner, its heading written in word by word as it scrolls in (photo-led break)
 *   5. products-category-carousel   the store's 3rd category, priciest first, three products (library)
 *   6. banner        the swatch wall: a wide photo on the paper band, the words under it (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's (2 across on a tablet)
 *   8. newsletter    a centred sign-up on the cobalt band, last; the one-line footer closes the page
 * No promises section: the plan's home has none, and every promise a supplies shop could make for any seller is
 * already on the product pages.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  storyBinds, type Bind,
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
import { ALWAN_KEY, RADIUS } from "./theme";

const section = kitSections(ALWAN_KEY);
const lib = themeLib(ALWAN_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("line");

/**
 * Motion: the theme's level is `cinematic` (index.ts; `MOTION_LEVEL_RULES` sets every kit body section not set here).
 * The hero keeps the level's own (on screen at load, its words fade out as they leave). Set here: the category tiles
 * wipe up in turn (`reveal`; the level would blur them, their photos carry no photo mark), the story's heading is
 * written in word by word while its photo drifts (the kit has no scroll-filled highlight text, so `words` stands in
 * for it), and the sign-up's heading too.
 */
export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial({ media: "beside" }), { link: SHOP, layout: "beside", tone: "page" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "portrait", align: "center", motion_entrance: "reveal" }),
  // Its items and link follow the journey (`primary` in index.ts). Centred cards, every packshot whole on the white stage.
  section("products", productsGrid(), { card_style: "centered", photo_ratio: "square", align: "center", all_position: "foot" }),
  section("story", story({ mediaSide: "start" }), {
    link: "/about",
    media_side: "start",
    layout: "split",
    ratio: "portrait",
    button_style: "link",
    section_space: "large",
    motion_entrance: "words",
    motion_scroll: "parallax",
  }),
  // The store's 3rd category, priciest first. In the demo it holds none of the main grid's or the library grid's
  // products. Three across (the row rule): every demo category holds three products.
  lib("products-category-carousel", { lists: [{ offset: 2 }, { categoryIndex: 3, limit: 3, sort: "price-desc" }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  // The swatch wall: the wide 21:9 photo, the words under it, on the paper band.
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "wide", tone: "shelf", button_style: "outline" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  // 2 across on a tablet (two rows of 2, never 3 + 1).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", tone: "brand", frame: "band", motion_entrance: "words" }),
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
 * - the editorial hero frames a 4:5 photo beside its words, so it takes the content's tall photo on every screen (no
 *   phone crop);
 * - the category line is optional;
 * - the swatch wall is the kit's banner (a `story`), its eyebrow optional;
 * - the About photo is the content's own (`photos.about`), else the story's.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.image": "photos.hero.tall",
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
