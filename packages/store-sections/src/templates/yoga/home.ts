/**
 * Sukoon's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a quiet practice shop (mats and props, which kind,
 * what others choose, the shop, mats, what each prop is for):
 *   1. hero          editorial `beside`: a calm heading, the empty studio framed beside the text
 *   2. collections   the categories as ruled rows, the first one's photo beside them
 *   3. products      the four most ordered (journey: best sellers), plain square cards
 *   4. story         the studio by day beside its words on the linen shelf (photo-led break)
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. props         the props as four square photos with what each is for
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a ruled sign-up letter, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroEditorial } from "../kit/sections/hero-editorial";
import { imageRows } from "../kit/sections/image-rows";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, YOGA_KEY } from "./theme";

const section = kitSections(YOGA_KEY);
const lib = themeLib(YOGA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "beside", tone: "page" }),
  // Every category of the shop (Sukoon has eight).
  section("collections", collectionList(), { link: SHOP, style: "rows", lead: "photo", categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "plain", photo_ratio: "square" }),
  section("story", story({ mediaSide: "end" }), { link: "/about", tone: "shelf", media_side: "end", button_style: "link" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("props", imageRows(), { layout: "columns", marker: "none", ratio: "square" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "page", frame: "ruled" }),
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
 * - the hero's eyebrow is optional;
 * - the category line and the main grid's line are optional;
 * - the story's eyebrow and button are optional;
 * - the props are the kit's `features` with their photos
 *   (`photos.features`): a title, then four items of a photo, a title and a
 *   line; everything but the title optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  "story.button": optional("story.cta"),
  "props.eyebrow": optional("features.eyebrow"),
  "props.heading": "features.title",
  "props.line": optional("features.line"),
  ...Object.fromEntries(
    range(4).flatMap((i) => [
      [`props.item.${i}.image`, optional(`photos.features.${i}`)],
      [`props.item.${i}.image_alt`, optional(`features.items.${i}.alt`)],
      [`props.item.${i}.title`, optional(`features.items.${i}.title`)],
      [`props.item.${i}.text`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
