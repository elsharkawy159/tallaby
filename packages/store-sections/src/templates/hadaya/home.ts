/**
 * Hadaya's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a gift buyer's journey (the occasion, which kind, what
 * others give, more of the first kind, what else):
 *   1. hero          editorial `poster` on the brand blue: the words large, the wooden rainbow in a small frame
 *   2. collections   every category as a ring with its count, centred
 *   3. products      the four most ordered (journey: best sellers), shelf cards
 *   4. banner        wrapped gift boxes overlapping their words (photo-led break)
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. marquee       the occasions in large moving words
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. promises      four product promises
 *   9. newsletter    a split sign-up on the peach shelf, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, promisesBinds,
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
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { textMarquee } from "../kit/sections/text-marquee";
import { themeLib, type ThemeSection } from "../kit/theme";
import { HADAYA_KEY, RADIUS } from "./theme";

const section = kitSections(HADAYA_KEY);
const lib = themeLib(HADAYA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_categories: true });
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "poster", tone: "brand" }),
  // Every category of the shop (Hadaya has eight).
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "ring", align: "center", show_count: true, categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "shelf", links: "categories", links_style: "pills" }),
  section("banner", story({ mediaSide: "start" }), { link: SHOP, layout: "overlap", media_side: "start", button_style: "outline" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("marquee", textMarquee(), { size: "large", tone: "page", separator: "star" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  // Product promises, so no truck: nothing here speaks of delivery.
  section("promises", promises(), { icon_1: "box", icon_2: "heart", icon_3: "shield", icon_4: "chat" }),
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
 * - the hero's eyebrow is optional, and the poster shows its photo without a
 *   phone crop;
 * - the category line and the main grid's line are optional;
 * - the banner's eyebrow and button are optional;
 * - the moving words are the hero's three tags (optional: without them the
 *   line is not drawn);
 * - the promises title is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.button": optional("banner.cta"),
  ...Object.fromEntries([0, 1, 2].map((i) => [`marquee.phrase.${i}.text`, optional(`hero.badges.${i}`)])),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
