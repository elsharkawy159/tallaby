/**
 * Ishara's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the
 * copy lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a phone shopper's walk (which device, what just
 * arrived, how the phones compare, what goes with a phone, the accessories,
 * tablets and watches, more new devices, news by letter):
 *   1. hero          split on the titanium violet band: the words at the start, the phone on a lilac stage at the end
 *   2. collections   the categories as huge names in ruled rows, the first one's photo beside the list
 *   3. products      the four newest (journey), kit grid, framed cards on the 3:4 white stage
 *   4. compare       THE SPEC SHEET, the signature (sections/spec-sheet.ts): the store's first category (phones in
 *                    the demo) side by side, the seller's rows, row names pinned while a phone swipes the columns
 *   5. story         the phone and what goes with it, `two-tone` on the brand colour (photo-led break)
 *   6. products-category-carousel   the store's 4th category (accessories), three across (library)
 *   7. banner        tablets and smartwatches, a wide photo with the words under it (photo-led break)
 *   8. products-grid the library grid: the next four newest, none of the main grid's
 *   9. newsletter    a huge heading on the brand colour, last; the line footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts).
 * No React here.
 */
import { L } from "../../../designs/_kit";
import type { LiquidPage } from "../../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, storyBinds,
  type Bind,
} from "../../kit/bind";
import { kitSections } from "../../kit/compose";
import { aboutPage } from "../../kit/sections/about-page";
import { collectionList } from "../../kit/sections/collection-list";
import { contactPage } from "../../kit/sections/contact-page";
import { faqPage } from "../../kit/sections/faq-page";
import { footerSection } from "../../kit/sections/footer";
import { headerSection } from "../../kit/sections/header";
import { heroSplit } from "../../kit/sections/hero-split";
import { newsletter } from "../../kit/sections/newsletter";
import { productsGrid } from "../../kit/sections/products-grid";
import { story } from "../../kit/sections/story";
import { themeLib, type ThemeSection } from "../../kit/theme";
import { SPEC_ROWS, specSheet } from "./sections/spec-sheet";
import { ISHARA_KEY, RADIUS } from "./theme";

const section = kitSections(ISHARA_KEY);
const lib = themeLib(ISHARA_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("line");

/** How many phones the demo sheet compares (`COMPARED` in demo.ts), and where they start among the first category's products. */
export const SHEET_PHONES = 3;
export const SHEET_OFFSET = 3;

export const HOME: readonly ThemeSection[] = [
  // The device is the picture: the phone on its own lilac stage at the end of the violet band.
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, link2: NEW, button2_style: "quiet", media_side: "end", frame: "bleed", tone: "brand", image_shape: "stage", accent_shape: true }),
  // The kinds of device as huge names in ruled rows, the first one's photo beside them.
  section("collections", collectionList(), { link: SHOP, style: "big", lead: "photo", show_count: false, categories: { source: "all", limit: 4 } }),
  // Its items and link follow the journey (`primary` in index.ts). Framed cards on the 3:4 white stage.
  section("products", productsGrid(), { card_style: "framed", photo_ratio: "portrait", wishlist: true, all_position: "head" }),
  // The signature: the store's first category, three of its products after the newest, side by side.
  section("compare", specSheet(), {
    link: SHOP,
    items: { source: "category", category_index: 1, sort: "newest", offset: SHEET_OFFSET, limit: SHEET_PHONES },
  }),
  // The phone and what goes with it: the violet half beside the photo.
  section("story", story({ mediaSide: "end" }), { link: SHOP, layout: "two-tone", ratio: "square", tone: "brand", media_side: "end", button_style: "outline" }),
  // The store's 4th category (accessories in the demo), three across: none of them is in either grid (the row rule).
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "start" }), { link: SHOP, layout: "wide", ratio: "landscape", tone: "page", button_style: "link" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("أجهزة أخرى وصلت حديثًا", "More new arrivals"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "brand", frame: "band" }),
];

/** Generic shop words this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the split hero shows one photo, the tall one (the phone standing up), and
 *   an optional second button (`custom.hero-cta-2`, to the newest);
 * - the sheet's heading, line and view-all text, its row names and its
 *   `phone` blocks read the theme's own `custom.compare-*` and `custom.spec-*`
 *   slots, all optional: a pack without them shows the products side by side
 *   with the kit's default heading and no rows;
 * - the story's and the banner's eyebrows are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.button2": optional("custom.hero-cta-2"),
  "hero.image": "photos.hero.tall",
  "hero.image_alt": "hero.alt",
  ...collectionBinds(),
  ...productsBinds(),
  "compare.heading": optional("custom.compare-title"),
  "compare.line": optional("custom.compare-line"),
  "compare.button": optional("custom.compare-cta"),
  ...Object.fromEntries(range(SPEC_ROWS).map((i) => [`compare.row_${i + 1}`, optional(`custom.spec-row-${i + 1}`)])),
  ...Object.fromEntries(
    range(SHEET_PHONES).flatMap((i) => [
      [`compare.phone.${i}.match`, optional(`custom.spec-${i + 1}-match`)],
      ...range(SPEC_ROWS).map((k) => [`compare.phone.${i}.v${k + 1}`, optional(`custom.spec-${i + 1}-v${k + 1}`)]),
    ]),
  ),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
