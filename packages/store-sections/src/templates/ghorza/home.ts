/**
 * Ghorza's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a men's shoe shopper's journey (which occasion, what
 * is on the shelf, what is it made of, what does each kind cost):
 *   1. hero          split on the espresso stage: the shoe beside the copy, a price tag on its corner, the size range under it
 *   2. collections   the types on tall tiles, each name on a fade over its photo (4 across, 2 on a phone)
 *   3. products      four from the shelf (journey: best sellers), kit grid, framed paper cards
 *   4. story         the leather story beside its photo, three ticked points (photo-led break)
 *   5. products-category-carousel   the store's 2nd category, priciest first (library)
 *   6. banner        the spotlight photo with its line (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. range         the kinds of shoes and their starting prices (the trade's own section; only with the pack's range)
 *   9. newsletter    one espresso strip, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  storyBinds, type Bind,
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
import { services } from "../kit/sections/services";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { GHORZA_KEY, RADIUS } from "./theme";

const section = kitSections(GHORZA_KEY);
const lib = themeLib(GHORZA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"));
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, link2: "/faq", media_side: "end", frame: "bleed", tone: "brand", image_shape: "fill" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "tall", label: "fade" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "framed" }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "split", media_side: "end" }),
  // The store's 2nd category, priciest first: in the mens-shoes pack (oxfords and derbies) it opens with a pair neither grid leads with.
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 4, sort: "price-desc" }] }),
  section("banner", story({ mediaSide: "start" }), { link: SHOP, layout: "inset" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("range", services(), { layout: "cards", columns: 4 }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "brand" }),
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
 * - the hero shows one photo, the tall crop (the wide one when a content has
 *   none); its second button (to the FAQ) is the kit's `hero.cta2`; the price
 *   tag is the pack's own (`custom.hero-tag-*`) and the size range one
 *   highlight from `hero.badges`, each hidden without its slots;
 * - the category line is optional; the story's three ticked points are the
 *   first three features' titles;
 * - the range reads the pack's own kinds and prices (`custom.service-*`);
 *   without them it has no card and draws nothing.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.image": firstOf("photos.hero.tall", "photos.hero.wide"),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.button2": optional("hero.cta2"),
  "hero.tag_kicker": optional("custom.hero-tag-label"),
  "hero.tag_title": optional("custom.hero-tag-price"),
  "hero.tag_line": optional("custom.hero-tag-line"),
  "hero.highlight.0.value": optional("hero.badges.1"),
  "hero.highlight.0.label": optional("hero.badges.0"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  ...Object.fromEntries([0, 1, 2].map((i) => [`story.point.${i}.text`, optional(`features.items.${i}.title`)])),
  ...bannerBinds(),
  "range.heading": optional("custom.service-title"),
  "range.line": optional("custom.service-line"),
  ...Object.fromEntries([1, 2, 3, 4].flatMap((n) => [
    [`range.item.${n - 1}.title`, optional(`custom.service-${n}-title`)],
    [`range.item.${n - 1}.line`, optional(`custom.service-${n}-line`)],
    [`range.item.${n - 1}.value`, optional(`custom.service-${n}-price`)],
  ])),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
