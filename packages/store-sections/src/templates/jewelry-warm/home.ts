/**
 * Tibr's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a leather goods buyer's journey (which piece, what
 * sells, what it is made of, how to keep it):
 *   1. hero          editorial `beside` on the cordovan band: the heading set large beside one framed photo of the bench
 *   2. collections   portrait category tiles, each name on a paper tag over the photo (4 across, 2 on a phone)
 *   3. products      the four newest pieces (journey: newest), kit grid, plain cards, "view all" at the foot
 *   4. story         a wide photo of the leather with the words on a card over its corner (photo-led break)
 *   5. products-category-carousel   the store's 1st category (library)
 *   6. care          the care corner: four ticked habits beside a photo of the tools (the trade's own section)
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    split on the cordovan, last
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
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroEditorial } from "../kit/sections/hero-editorial";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { JEWELRY_WARM_KEY, RADIUS } from "./theme";

const section = kitSections(JEWELRY_WARM_KEY);
const lib = themeLib(JEWELRY_WARM_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"));
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "beside", tone: "brand" }),
  section("collections", collectionGrid({ columns: 4, label: "on" }), { link: SHOP, shape: "portrait" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", all_position: "foot" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "overlap" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("care", features(), { layout: "photo", marker: "check", align: "start", tone: "shelf" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("قطع أخرى من التشكيلة.", "More pieces from the range.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("promises", promises(), { icon_1: "shield", icon_2: "box", icon_3: "heart", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "brand" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const HABITS = [0, 1, 2, 3];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero's framed photo is the tall crop, the wide one when a content has none;
 * - the category line is optional;
 * - the care corner is the kit's four features beside the banner photo (the
 *   belts and wallets pack: the leather tools), its eyebrow and line optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.image": firstOf("photos.hero.tall", "photos.hero.wide"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  "care.eyebrow": optional("features.eyebrow"),
  "care.heading": "features.title",
  "care.line": optional("features.line"),
  "care.image": "photos.banner",
  "care.image_alt": "banner.alt",
  ...Object.fromEntries(HABITS.flatMap((i) => [[`care.feature.${i}.title`, `features.items.${i}.title`], [`care.feature.${i}.line`, `features.items.${i}.line`]])),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
