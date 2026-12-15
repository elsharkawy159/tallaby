/**
 * Masa's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a gold buyer's journey (what is there, what is new,
 * how it is priced, what each piece states):
 *   1. hero          full, `panel` and `banner`: the gold in a dark window inset from the page, the words centred on it
 *   2. collections   the pieces on portrait tiles, centred (4 across, 2 on a phone)
 *   3. products      the four newest pieces (journey: newest), kit grid, plain centred cards on the white stage
 *   4. story         gold is weighed: the balance photo beside the words, on the shelf (photo-led break)
 *   5. products-category-carousel   the store's 2nd category (library)
 *   6. ledger        what every piece states (karat, weight, making charge, size), four ruled numbered cells (the trade's own section)
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    a quiet column between two hairlines, last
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
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroFull } from "../kit/sections/hero-full";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { JEWELRY_LUXE_KEY, RADIUS } from "./theme";

const section = kitSections(JEWELRY_LUXE_KEY);
const lib = themeLib(JEWELRY_LUXE_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, align: "center", height: "banner", frame: "panel" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "portrait", align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", align: "center", all_position: "foot" }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "split", ratio: "portrait", tone: "shelf", button_style: "link" }),
  // The store's 2nd category: the 1st (gold-jewelry: bands and rings) opens the main grid.
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 4 }] }),
  section("ledger", features(), { layout: "ruled", marker: "number", align: "center", columns: 4 }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("قطع أخرى من التشكيلة.", "More pieces from the range.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  // Product promises: nothing in them speaks of delivery, so no truck.
  section("promises", promises(), { icon_1: "shield", icon_2: "box", icon_3: "heart", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", tone: "page", frame: "ruled" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const CELLS = [0, 1, 2, 3];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero shows the content's eyebrow over the heading;
 * - the category eyebrow and line are optional;
 * - the ledger is the kit's four features (what a piece states), its eyebrow and line optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": "hero.eyebrow",
  ...collectionBinds(),
  "collections.eyebrow": optional("categories.eyebrow"),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  "ledger.eyebrow": optional("features.eyebrow"),
  "ledger.heading": "features.title",
  "ledger.line": optional("features.line"),
  ...Object.fromEntries(CELLS.flatMap((i) => [[`ledger.feature.${i}.title`, `features.items.${i}.title`], [`ledger.feature.${i}.line`, `features.items.${i}.line`]])),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
