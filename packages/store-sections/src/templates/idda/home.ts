/**
 * Idda's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, lists, the form kind): the copy lives
 * in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a tools shopper's journey (what does the shop carry,
 * which aisle, what do people buy, can I trust the details, one aisle in full,
 * the power tools, more, what the shop says, keep in touch):
 *   1. hero          editorial `poster` on the concrete page: a top line, the workbench photo in a wide frame, the trade's
 *                    name huge under it (no phone crop: the poster frames the wide photo)
 *   2. collections   the categories four across like tools on a pegboard, square-cornered 3:4 tiles, the names on the photos
 *   3. products      the four most ordered (journey: best sellers), plain cards with square photos, a tight grid
 *   4. story         the shop's shelves beside a few words about the product pages (photo-led break)
 *   5. products-category-carousel   the store's 3rd category, priciest first, three products (library)
 *   6. showcase      the store's 1st category (power tools in the demo) as slim rows beside the workbench photo, its
 *                    cart buttons hidden: a photo-led panel, so it breaks the two product lists around it
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's (2 across on a tablet)
 *   8. promises      three plain lines about the catalogue
 *   9. newsletter    words beside the form on the plywood band, last; the one-line footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds, type Bind,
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
import { productsShowcase } from "../kit/sections/products-showcase";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { IDDA_KEY, RADIUS } from "./theme";

const section = kitSections(IDDA_KEY);
const lib = themeLib(IDDA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("line");

/**
 * Motion (the theme's level is `cinematic`, index.ts; `MOTION_LEVEL_RULES` sets every other kit body section): the
 * product sections' headings and cards scale in instead of the level's blur, and the category tiles wipe up in turn
 * (`reveal`; the level would blur them, since their photos carry no photo mark). The hero, story and newsletter keep the
 * level's own (the poster's copy fades out as it leaves, the story photo unmasks and drifts).
 */
const SCALE_IN = { motion_entrance: "scale" } as const;

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "poster", tone: "page" }),
  section("collections", collectionGrid({ columns: 4, label: "on" }), { link: SHOP, shape: "tall", motion_entrance: "reveal" }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "plain", photo_ratio: "square", ...SCALE_IN }),
  section("story", story({ mediaSide: "end" }), { link: SHOP, media_side: "end", ratio: "portrait", tone: "page", button_style: "outline" }),
  // The store's 3rd category, priciest first. In the demo it holds none of the main grid's or the library grid's
  // products. Three across (the row rule): every demo category holds three products. The platform's carousel still sizes
  // its cards for 4 on a computer (kit README, "What else a theme must know").
  lib("products-category-carousel", { lists: [{ offset: 2 }, { categoryIndex: 3, limit: 3, sort: "price-desc" }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  // The store's 1st category as slim rows beside the workbench photo, priciest first. Its cart buttons are hidden: the
  // main grid is the home's one set of four "Add to cart" buttons (kit README, "What a theme must declare").
  section("showcase", productsShowcase(), {
    panel: "photo",
    panel_side: "start",
    panel_width: "wide",
    list_style: "rows",
    columns: 1,
    actions: "hide",
    items: { source: "category", category_index: 1, limit: 3, sort: "price-desc" },
    ...SCALE_IN,
  }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  // 2 across on a tablet (two rows of 2, never 3 + 1).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  // Three promises about the catalogue (the 4th place is optional and empty in the demo). Icons only: no truck, shield or
  // refresh, which would read as delivery, warranty or exchange promises the seller may not make.
  section("promises", promises(), { icon_1: "box", icon_2: "heart", icon_3: "chat", ...SCALE_IN }),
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
 * Slot → setting. The kit defaults, with these changes:
 * - the poster frames the wide photo, so it takes no phone crop; its top line is the hero's eyebrow (optional);
 * - the category line is optional;
 * - the showcase panel is the kit's banner: its title, an optional line and eyebrow, the wide workbench photo;
 * - the promises are the kit's trust lines, with no heading, the 4th place optional;
 * - the About photo is the content's own (`photos.about`: the tall drill shot), else the story's.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  "showcase.eyebrow": optional("banner.eyebrow"),
  "showcase.heading": "banner.title",
  "showcase.line": optional("banner.line"),
  "showcase.image": "photos.banner",
  "showcase.image_alt": "banner.alt",
  ...Object.fromEntries([0, 1, 2].flatMap((i) => [[`promises.title_${i + 1}`, `trust.${i}.title`], [`promises.line_${i + 1}`, `trust.${i}.line`]])),
  "promises.title_4": optional("trust.3.title"),
  "promises.line_4": optional("trust.3.line"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
