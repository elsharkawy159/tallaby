/**
 * Zeina's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a car owner's journey (which area of the car, what do
 * people pick, who are we, the covers in full, what can I count on, more):
 *   1. hero          mosaic `bento`: the words, the ambient light photo, the featured piece and a note
 *   2. collections   the areas of the car as round photos in rings, centred
 *   3. products      the four most ordered pieces (journey), names over tall photos
 *   4. story         the shop's story on the violet two-tone band (photo-led break)
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. promises      four plain promises about the products
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a big sign-up on the tint, last; the violet brand footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, promisesBinds, storyBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, ZEINA_KEY } from "./theme";

const section = kitSections(ZEINA_KEY);
const lib = themeLib(ZEINA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "bento", link: SHOP }),
  section("collections", collectionGrid({ columns: 3 }), { link: SHOP, shape: "ring", label: "below", align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "overlay", photo_ratio: "portrait" }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "two-tone", tone: "brand", media_side: "end" }),
  // The store's 1st category (covers, in the demo), a row of four.
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  // Product promises: nothing in them speaks of delivery, so no truck.
  section("promises", promises(), { icon_1: "heart", icon_2: "box", icon_3: "shield", icon_4: "chat" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "tint" }),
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
 * - the bento's photo is the hero's wide photo, its eyebrow optional; its
 *   note on the violet is the hero's first two tags (optional: without the
 *   first one the note is not drawn);
 * - the category line and the promises' heading are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  "hero.note_value": optional("hero.badges.0"),
  "hero.note_line": optional("hero.badges.1"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
