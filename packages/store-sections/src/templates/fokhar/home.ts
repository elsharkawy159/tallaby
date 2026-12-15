/**
 * Fokhar's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a ceramics shopper's journey (what is on the shelf,
 * which kind, what is new, how it is made, one kind in depth, how it looks
 * set out, more new pieces):
 *   1. hero          mosaic `bento`: the words, the painted mugs tall, the first featured piece, a terracotta note
 *   2. collections   every category as a portrait photo with its name on it
 *   3. products      the four newest (journey), framed square cards
 *   4. making        how ceramics are made: three steps beside one photo that changes with the step (photo-led break)
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. gallery       a wall of printed photos: plates, bowls and mugs set out (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. newsletter    a sign-up strip on the brand colour, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { galleryGrid } from "../kit/sections/gallery-grid";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { imageRows } from "../kit/sections/image-rows";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { themeLib, type ThemeSection } from "../kit/theme";
import { FOKHAR_KEY, RADIUS } from "./theme";

const section = kitSections(FOKHAR_KEY);
const lib = themeLib(FOKHAR_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("minimal"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  // The words, a tall photo, the store's first featured piece (a link, no cart button) and a note, as tiles.
  section("hero", heroMosaic(), { layout: "bento", link: SHOP }),
  // Every category of the shop (Fokhar has five), one row of portrait photos on a computer.
  section("collections", collectionGrid({ columns: 5 }), { link: SHOP, shape: "portrait", label: "on" }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "framed", photo_ratio: "square" }),
  section("making", imageRows(), { layout: "steps", marker: "step", ratio: "square", tone: "shelf" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("gallery", galleryGrid(), { layout: "mosaic", frame: "print", network: "none", ratio: "square", align: "center" }),
  // The next four newest: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("قطع أخرى وصلت حديثًا.", "More pieces that just arrived.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "brand" }),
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
 * - the bento's photo is the hero's wide photo, its eyebrow optional; its
 *   note is the first promise, optional;
 * - the category line and the main grid's line are optional;
 * - the making steps are the kit's `features` (a title, then up to four items
 *   of a photo, its description, a title and a line), all but the title optional;
 * - the photo wall is the content's lookbook photos, each described by a
 *   `custom.wall-N` line; its heading is the lookbook's line; all optional
 *   (with no photo the wall draws nothing).
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  "hero.note_value": optional("trust.0.title"),
  "hero.note_line": optional("trust.0.line"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "making.eyebrow": optional("features.eyebrow"),
  "making.heading": "features.title",
  "making.line": optional("features.line"),
  ...Object.fromEntries(
    range(KIT_COUNTS.features).flatMap((i) => [
      [`making.item.${i}.image`, optional(`photos.features.${i}`)],
      [`making.item.${i}.image_alt`, optional(`features.items.${i}.alt`)],
      [`making.item.${i}.title`, optional(`features.items.${i}.title`)],
      [`making.item.${i}.text`, optional(`features.items.${i}.line`)],
    ]),
  ),
  "gallery.heading": optional("lookbook.line"),
  ...Object.fromEntries(
    range(KIT_COUNTS.lookbook).flatMap((i) => [
      [`gallery.photo.${i}.image`, optional(`photos.lookbook.${i}`)],
      [`gallery.photo.${i}.image_alt`, optional(`custom.wall-${i}`)],
    ]),
  ),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
