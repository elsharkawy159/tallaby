/**
 * Zay's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, a basics shopper's journey (the week's kit, which
 * kind, what is new, what it is made of, what makes it good):
 *   1. hero          collage: three photos numbered 01 to 03 with their names, beside the words
 *   2. collections   the categories as an index in big type
 *   3. products      the four newest pieces (journey), kit grid, centred cards, the categories as quick links
 *   4. detail        one wide photo under the fabric story, its button to the About page (photo-led break)
 *   5. products-category-carousel   the store's 2nd category, a row of 4 (library)
 *   6. features      four promises listed beside the banner photo (photo-led break)
 *   7. products-grid the library grid: the next eight newest pieces, so none of the main grid's
 *   8. newsletter    split, on the grey shelf; the one-line footer closes the page
 * The kit `story` is not used: its default button text («اعرف المزيد») holds
 * the theme's Arabic name as a substring, which `testLiquidTemplate` refuses.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import { aboutBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, type Bind } from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { photoDetail } from "../kit/sections/photo-detail";
import { productsGrid } from "../kit/sections/products-grid";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, ZAY_KEY } from "./theme";

const section = kitSections(ZAY_KEY);
const lib = themeLib(ZAY_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("centered"));
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "collage", link: NEW, numbered: true }),
  // Every category of the store, up to eight, as a big-type index.
  section("collections", collectionList(), { link: SHOP, style: "big", categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "centered", links: "categories", links_style: "underline" }),
  section("detail", photoDetail(), { layout: "notes", ratio: "wide", link: "/about" }),
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 4 }] }),
  section("features", features(), { layout: "photo", marker: "check", tone: "shelf" }),
  // The next eight newest pieces: never one of the main grid's four while it shows the newest. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 8 }],
    text: { "وصل حديثًا": L("قطع جديدة أخرى", "More new in"), "أحدث المنتجات في المتجر.": L("قطع أخرى وصلت حديثًا.", "More pieces that just arrived.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "shelf" }),
];

/** Generic shop words this theme writes itself: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the collage's three photos are the content's first three lookbook photos
 *   (the first falls back to the wide hero photo), captioned by the hero's
 *   three tags; the eyebrow, captions and the 2nd and 3rd photos are optional;
 * - the main grid's line and the category line are optional;
 * - the photo detail is the story: its eyebrow, title, text, photo and button (optional);
 * - the promises list (`trust`) sits beside the banner photo, under the
 *   promises title and line (optional).
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": firstOf("photos.lookbook.0", "photos.hero.wide"),
  "hero.image_alt": "hero.alt",
  "hero.caption": optional("hero.badges.0"),
  "hero.tile.0.image": optional("photos.lookbook.1"),
  "hero.tile.0.caption": optional("hero.badges.1"),
  "hero.tile.1.image": optional("photos.lookbook.2"),
  "hero.tile.1.caption": optional("hero.badges.2"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "detail.eyebrow": optional("story.eyebrow"),
  "detail.heading": "story.title",
  "detail.line": "story.text",
  "detail.image": "photos.story",
  "detail.image_alt": "story.alt",
  "detail.button": optional("story.cta"),
  "features.heading": optional("promises.title"),
  "features.line": optional("promises.line"),
  "features.image": "photos.banner",
  "features.image_alt": optional("banner.alt"),
  ...Object.fromEntries(range(KIT_COUNTS.trust).flatMap((i) => [[`features.feature.${i}.title`, `trust.${i}.title`], [`features.feature.${i}.line`, `trust.${i}.line`]])),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
