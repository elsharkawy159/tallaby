/**
 * Tawla's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a linen shopper's journey (what is on the table,
 * which piece, what is new, the range, more new pieces, what to check, one
 * kind in depth):
 *   1. hero          editorial `beside`: big words, the green runner photo beside the whole text column
 *   2. collections   every category as a wide photo with its name on a dark fade
 *   3. products      the four newest (journey), centred cards
 *   4. story         the folded linen, the range's words on a card over its corner (photo-led break)
 *   5. products-grid the library grid: the next four newest, none of the main grid's
 *   6. details       what every piece's page lists, the heading in a start column beside the points
 *   7. products-category-carousel   the store's 2nd category, a row of 4 (library)
 *   8. newsletter    a sign-up beside its words on the oatmeal shelf, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds, type Bind,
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
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, TAWLA_KEY } from "./theme";

const section = kitSections(TAWLA_KEY);
const lib = themeLib(TAWLA_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("bar"), { show_categories: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "beside", tone: "page" }),
  // Every category of the shop (Tawla has five), one row of wide photos on a computer.
  section("collections", collectionGrid({ columns: 5 }), { link: SHOP, shape: "landscape", label: "fade" }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "centered", photo_ratio: "portrait" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "overlap", media_side: "start", button_style: "link" }),
  // The next four newest: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("قطع أخرى وصلت حديثًا.", "More pieces that just arrived.") },
  }),
  section("details", features(), { layout: "side", marker: "check" }),
  // The store's 2nd category (the napkins, in the demo).
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 4 }] }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "shelf" }),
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
 * - the hero's photo stands beside the words on every screen, so it has no
 *   phone crop of its own; its eyebrow is optional;
 * - the category line and the main grid's line are optional;
 * - the details are the kit's `features` (a title, then four items of a title
 *   and a line); everything but the title optional;
 * - the story's eyebrow and button are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "details.eyebrow": optional("features.eyebrow"),
  "details.heading": "features.title",
  "details.line": optional("features.line"),
  ...Object.fromEntries(
    range(4).flatMap((i) => [
      [`details.feature.${i}.title`, optional(`features.items.${i}.title`)],
      [`details.feature.${i}.line`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  "story.button": optional("story.cta"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
