/**
 * Hodn's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a gift shopper's journey (what kinds, what do people
 * pick, what can I count on, one kind in full, who are we, more):
 *   1. hero          split: the teddy bear in an arch on the peach shelf, a honey circle behind it
 *   2. collections   the categories as cards, three across, with their counts
 *   3. products      the four most ordered toys (journey), shelf cards
 *   4. promises      four plain promises about the toys
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. story         the shop's story in a round photo with a honey ring (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a terracotta sign-up card, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, promisesBinds, storyBinds,
  type Bind,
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
import { KIDS_WARM_KEY, RADIUS } from "./theme";

const section = kitSections(KIDS_WARM_KEY);
const lib = themeLib(KIDS_WARM_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "start" }), {
    link: SHOP,
    link2: "/about",
    media_side: "start",
    frame: "panel",
    tone: "shelf",
    image_shape: "arch",
    accent_shape: true,
    eyebrow_style: "badge",
  }),
  section("collections", collectionGrid({ columns: 3 }), { link: SHOP, shape: "portrait", label: "card", show_count: true }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "shelf", align: "center" }),
  // Product promises: nothing in them speaks of delivery, so no truck.
  section("promises", promises(), { icon_1: "heart", icon_2: "box", icon_3: "shield", icon_4: "chat" }),
  // The store's 1st category (wooden toys, in the demo), a row of four.
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "circle", media_side: "end", tone: "shelf" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", tone: "brand", frame: "card" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("حكايتنا", "Our story"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the hero's eyebrow (a badge) and its second button (to the story) are optional;
 * - the category line and the promises' heading are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.button2": optional("hero.cta2"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...storyBinds(),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
