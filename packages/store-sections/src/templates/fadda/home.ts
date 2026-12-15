/**
 * Fadda's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a future silver pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a silver ring buyer's journey (what is new, which
 * kind, what it is made of):
 *   1. hero          editorial `below`: the heading set as large as a poster, one ring in a small framed photo off to one side
 *   2. collections   a numbered index of the categories, the first one's photo beside it
 *   3. products      the four newest rings (journey: newest), kit grid, framed paper cards
 *   4. story         the bench photo beside the words (photo-led break)
 *   5. products-category-carousel   the store's 1st category, three across (library)
 *   6. terms         the studio's terms: metal, finish, size and care in ruled rows (the trade's own section)
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    a short letter from the studio, last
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
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroEditorial } from "../kit/sections/hero-editorial";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { textList } from "../kit/sections/text-list";
import { themeLib, type ThemeSection } from "../kit/theme";
import { FADDA_KEY, RADIUS } from "./theme";

const section = kitSections(FADDA_KEY);
const lib = themeLib(FADDA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: "/products?sort=newest", layout: "below", tone: "page" }),
  section("collections", collectionList(), { link: SHOP, style: "index", lead: "photo" }),
  // Its items and link follow the journey (`primary` in index.ts, or a pack's).
  section("products", productsGrid(), { card_style: "framed" }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "split", ratio: "landscape", button_style: "link" }),
  // The store's 1st category, three across (the demo holds three rings).
  lib("products-category-carousel", { lists: [undefined, { limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("terms", textList(), { layout: "terms", tone: "shelf" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("قطع أخرى من التشكيلة.", "More pieces from the range.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("promises", promises(), { icon_1: "shield", icon_2: "box", icon_3: "heart", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "page" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("حكايتنا", "Our story"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const TERMS = [0, 1, 2, 3];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero's framed photo is the tall crop, the wide one when a content has none;
 * - the category line is optional;
 * - the newsletter shows its eyebrow and note, both optional;
 * - the terms are the kit's four features (a title and its line each), the line optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.image": firstOf("photos.hero.tall", "photos.hero.wide"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  "terms.heading": "features.title",
  "terms.line": optional("features.line"),
  ...Object.fromEntries(TERMS.flatMap((i) => [[`terms.item.${i}.title`, `features.items.${i}.title`], [`terms.item.${i}.text`, `features.items.${i}.line`]])),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  "newsletter.eyebrow": optional("newsletter.eyebrow"),
  "newsletter.note": optional("newsletter.note"),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
