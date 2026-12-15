/**
 * Mazaq's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, a fine-food hall (which aisle, the favourites, how
 * it is chosen, one aisle in full):
 *   1. hero          full, `video`: a muted produce video edge to edge, the words centred (its poster is the hero photo)
 *   2. collections   the aisles as tall photo tiles, the name fading in under each (a swipe row on a phone)
 *   3. products      the four most ordered (journey: best sellers), kit grid, plain centred cards, "View all" at the foot
 *   4. story         the story inset on a soft panel (photo-led break)
 *   5. products-category-carousel   the store's 1st category (library)
 *   6. promises      four promises
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a quiet column between two hairlines, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, promisesBinds,
  storyBinds, type Bind,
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
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { pexelsVideo } from "../library-template";
import { GROCERY_LUXE_KEY, RADIUS } from "./theme";

const section = kitSections(GROCERY_LUXE_KEY);
const lib = themeLib(GROCERY_LUXE_KEY, RADIUS);
const SHOP = "/products";
/** Pexels 9020663 (vegetables close up, 15 s, checked by eye 2026-10-28): no people, hands, labels or brands. */
const VIDEO = pexelsVideo(9020663, "9020663-uhd_2560_1440_25fps.mp4");

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { media: "video", video: VIDEO, link: SHOP, align: "center", height: "banner", frame: "bleed" }),
  section("collections", collectionGrid({ columns: 6 }), { link: SHOP, layout: "grid-rail", shape: "tall", label: "fade" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", align: "center", all_position: "foot" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "inset", tone: "shelf", button_style: "link" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  // Product promises, so no truck: nothing here speaks of delivery.
  section("promises", promises(), { icon_1: "heart", icon_2: "shield", icon_3: "box", icon_4: "chat" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", tone: "page", frame: "ruled" }),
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
 * - the hero's eyebrow is optional; its photo is the video's poster;
 * - the category line, the main grid's line and the promises title are optional;
 * - the story's eyebrow and button are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  "story.button": optional("story.cta"),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
