/**
 * Zahra's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a fashion jewelry buyer's journey (which piece, what
 * is loved, what it is made of):
 *   1. hero          mosaic `collage`: the words beside the big photo of the pieces, the banner photo lower at the end
 *   2. collections   tall category tiles, each name fading in over its photo (4 across, 2 on a phone)
 *   3. products      the four best sellers (journey: best sellers), kit grid, category chips over plain cards
 *   4. story         a teal half and a photo half in one rounded block (photo-led break)
 *   5. products-category-carousel   the store's 2nd category (library)
 *   6. closeup       one piece up close: its photo in a round frame between four numbered notes (the trade's own section)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    a teal card, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  promisesBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, ZAHRA_KEY } from "./theme";

const section = kitSections(ZAHRA_KEY);
const lib = themeLib(ZAHRA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "collage", link: SHOP, numbered: false }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "tall", label: "fade" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", align: "center", links: "categories", links_style: "chips" }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "two-tone", tone: "page" }),
  // The store's 2nd category: the main grid's best sellers lead with the 1st.
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 4 }] }),
  section("closeup", features(), { layout: "orbit", marker: "number", align: "center", tone: "shelf" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("promises", promises(), { icon_1: "heart", icon_2: "shield", icon_3: "box", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", tone: "brand", frame: "card" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const NOTES = [0, 1, 2, 3];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the collage's big photo is the wide hero photo (no phone crop), and its
 *   lower photo the banner's, both optional past the first;
 * - the category eyebrow and line are optional;
 * - the close-up reads the pack's "up close" photo and words (`photos.look`,
 *   `look`) and its four piece notes (`custom.anatomy-N-*`, the fashion
 *   jewelry pack's), else the banner photo and the kit's four features.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": "hero.eyebrow",
  "hero.tile.0.image": optional("photos.banner"),
  "hero.tile.0.image_alt": optional("banner.alt"),
  ...collectionBinds(),
  "collections.eyebrow": optional("categories.eyebrow"),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  "closeup.eyebrow": optional(firstOf("look.eyebrow", "features.eyebrow")),
  "closeup.heading": firstOf("look.title", "features.title"),
  "closeup.line": optional(firstOf("look.text", "features.line")),
  "closeup.image": firstOf("photos.look.src", "photos.banner"),
  "closeup.image_alt": firstOf("look.alt", "banner.alt"),
  ...Object.fromEntries(
    NOTES.flatMap((i) => [
      [`closeup.feature.${i}.title`, firstOf(`custom.anatomy-${i + 1}-title`, `features.items.${i}.title`)],
      [`closeup.feature.${i}.line`, firstOf(`custom.anatomy-${i + 1}-line`, `features.items.${i}.line`)],
    ]),
  ),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
