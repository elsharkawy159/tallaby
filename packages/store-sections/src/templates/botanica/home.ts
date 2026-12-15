/**
 * Sage's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, a natural care shopper's journey (what is it, which
 * kind, what do people order, how is it made, what sets it apart):
 *   1. hero          split: the words beside an arched photo on the start side, on the honey panel
 *   2. collections   ringed round tiles in a centred grid, with each category's count
 *   3. products      the four best sellers (journey), centred cards
 *   4. making        three numbered steps, each with its photo: plant, press, bottle (photo-led break)
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. apart         what sets the products apart, as a bento of four points
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a letter on the tint, last; the columns footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { imageRows } from "../kit/sections/image-rows";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { themeLib, type ThemeSection } from "../kit/theme";
import { BOTANICA_KEY, RADIUS } from "./theme";

const section = kitSections(BOTANICA_KEY);
const lib = themeLib(BOTANICA_KEY, RADIUS);
const SHOP = "/products";

/** The making's steps (the kit's first three features). */
const STEPS = [0, 1, 2] as const;

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "start" }), { link: SHOP, media_side: "start", frame: "panel", tone: "shelf", image_shape: "arch" }),
  section("collections", collectionGrid({ columns: 6 }), { link: SHOP, shape: "ring", align: "center", show_count: true }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "centered", align: "center", photo_ratio: "square" }),
  section("making", imageRows(), { layout: "steps", marker: "step", ratio: "portrait" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("apart", features(), { layout: "bento", marker: "icon", icon_style: "circle", tone: "shelf" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "tint" }),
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
 * - the split hero shows one photo on every screen (the tall crop, else the wide one); its eyebrow is optional;
 * - the making is the kit's features: its heading, then its first three
 *   points with their photos (`photos.features`), all optional, so a step
 *   without its photo or words is dropped;
 * - what sets the products apart are the four promises (`trust`), under the
 *   promises heading (optional).
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.image": "photos.hero.tall",
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "making.eyebrow": optional("features.eyebrow"),
  "making.heading": "features.title",
  "making.line": optional("features.line"),
  ...Object.fromEntries(
    STEPS.flatMap((i) => [
      [`making.item.${i}.image`, optional(`photos.features.${i}`)],
      [`making.item.${i}.image_alt`, optional(`features.items.${i}.alt`)],
      [`making.item.${i}.title`, optional(`features.items.${i}.title`)],
      [`making.item.${i}.text`, optional(`features.items.${i}.line`)],
    ]),
  ),
  "apart.heading": optional("promises.title"),
  "apart.line": optional("promises.line"),
  ...Object.fromEntries([0, 1, 2, 3].flatMap((i) => [[`apart.feature.${i}.title`, `trust.${i}.title`], [`apart.feature.${i}.line`, `trust.${i}.line`]])),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
