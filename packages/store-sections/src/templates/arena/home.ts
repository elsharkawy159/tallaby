/**
 * Arena's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, a player's journey (which gear, what players order,
 * the whole desk, one kind in depth, more gear, what to hear about):
 *   1. hero          full: one desk photo edge to edge under a dark scrim, the words on it (a tall crop on a phone)
 *   2. collections   square photo tiles with the name on the photo, four across (2 on a phone)
 *   3. products      the four most ordered (journey: best sellers), kit grid, shelf cards, a small label over the heading
 *   4. setup         the banner photo across the near-black band, its words beside it (photo-led break)
 *   5. products-category-carousel   the store's 1st category (library)
 *   6. promises      four promises
 *   7. products-grid the library grid: the next best sellers, none of the main grid's
 *   8. newsletter    on the near-black band, the player's interests as chips, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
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
import { heroFull } from "../kit/sections/hero-full";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { ARENA_KEY, RADIUS } from "./theme";

const section = kitSections(ARENA_KEY);
const lib = themeLib(ARENA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, height: "screen", frame: "bleed", tone: "dark" }),
  section("collections", collectionGrid({ columns: 4, label: "on", shape: "square" }), { link: SHOP }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "shelf" }),
  section("setup", story({ mediaSide: "start" }), { link: SHOP, layout: "wide", tone: "brand" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  // Product promises, so no truck: nothing here speaks of delivery.
  section("promises", promises(), { icon_1: "box", icon_2: "shield", icon_3: "chat", icon_4: "heart" }),
  // The next best sellers: never one of the main grid's four while it shows the best sellers. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "banner", tone: "brand" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the hero's eyebrow, the category line and the main grid's small label
 *   and line are optional;
 * - the setup band is the kit's banner (a `story`), its eyebrow and button optional;
 * - the promises title is optional;
 * - the sign-up's chips are the player's interests (`newsletter.interests`), optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.eyebrow": optional("products.primary.eyebrow"),
  "products.line": optional("products.primary.line"),
  ...bannerBinds("setup"),
  "setup.eyebrow": optional("banner.eyebrow"),
  "setup.button": optional("banner.cta"),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...Object.fromEntries(range(KIT_COUNTS.interests).map((i) => [`newsletter.topic.${i}.label`, optional(`newsletter.interests.${i}`)])),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
