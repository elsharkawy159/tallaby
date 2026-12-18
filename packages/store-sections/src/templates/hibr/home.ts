/**
 * Hibr's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the copy
 * lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a graphic-tee shopper's walk from a phone (what this
 * shop prints, which piece, what just arrived, the current drop, the tote
 * bags, the studio, more new designs, news of the next drop):
 *   1. hero          split on the print red panel, the photo at the start in a rounded panel: tees pegged on a line;
 *                    a tall crop for phones (the photo first there)
 *   2. collections   square tiles, each name on a paper label over its photo; a row on a computer, a swipe on a phone
 *   3. products      the four newest (journey), kit grid, plain cards on a square photo
 *   4. drop          THE DROP LINE, the signature (sections/print-line.ts): the drop's name, its stamped date line, a
 *                    wide photo with registration crosses and the drop's pieces hanging from a cord on the press-black
 *                    band (photo-led break); its photo drifts, its heading rises word by word
 *   5. products-category-carousel   the store's 4th category (tote bags), three across (library)
 *   6. gallery       the studio as instant prints pinned up, every other one set lower, on the proof-grey band
 *                    (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   8. newsletter    a strip on the print red band, last; the proof-sheet footer closes the page
 * Motion comes from the theme's level (`motionLevel: "cinematic"`, index.ts). No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { galleryGrid } from "../kit/sections/gallery-grid";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { themeLib, type ThemeSection } from "../kit/theme";
import { proofFooter } from "./sections/footer";
import { printLine } from "./sections/print-line";
import { HIBR_KEY, RADIUS } from "./theme";

const section = kitSections(HIBR_KEY);
const lib = themeLib(HIBR_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";
/** The studio photos of the gallery. */
export const STUDIO_PHOTOS = 4;

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
/** The theme's own footer: a print proof, its colour bar and registration crosses on the page colour (`sections/footer.ts`). */
export const FOOTER = proofFooter();

export const HOME: readonly ThemeSection[] = [
  // The words on the print red panel, the line of pegged tees at the start; the photo comes first on a phone.
  section("hero", heroSplit({ mediaSide: "start" }), { link: SHOP, media_side: "start", frame: "panel", tone: "brand", image_shape: "fill" }),
  // The kinds as square tiles, each name on a paper label: one row of five on a computer, a swipe on a phone.
  section("collections", collectionGrid({ columns: 5 }), {
    link: SHOP, layout: "grid-rail", columns: 5, shape: "square", label: "on", align: "start", show_count: false, categories: { source: "all", limit: 5 },
  }),
  // Its items and link follow the journey (`primary` in index.ts). Plain cards on a square photo.
  section("products", productsGrid(), { card_style: "plain", photo_ratio: "square" }),
  // The signature: the drop's pieces are the store's featured products (the section's default list).
  section("drop", printLine(), { link: NEW, tone: "ink", motion_entrance: "words", motion_scroll: "parallax" }),
  // The store's 4th category (tote bags in the demo), three across: none of them is in the grids or the drop (the row rule).
  // Never past the 4th: a store with fewer categories would get an empty row.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  // The studio, pinned up as instant prints, every other one lower, on the proof-grey band. No account to follow.
  section("gallery", galleryGrid(), {
    layout: "grid", columns: STUDIO_PHOTOS, columns_phone: 2, ratio: "portrait", frame: "print", stagger: true, corners: "square", gap: "normal", tone: "shelf", align: "start", network: "none",
  }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("تصاميم أخرى وصلت حديثًا", "More new designs"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "brand", frame: "band" }),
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
 * - the split hero takes the wide photo and, on a phone, the tall one;
 * - the category line is optional;
 * - the drop line is the kit's banner group: its eyebrow, title, line, button
 *   and photo (a pack's wide banner photo suits it), with the date line the
 *   theme's own `custom` slot; all but the title and photo optional;
 * - the gallery's heading is the lookbook line, its four photos the lookbook
 *   photos and their descriptions the theme's own `custom` slots (all
 *   optional: a photo a pack lacks is dropped, and with none the section
 *   draws nothing).
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "drop.eyebrow": optional("banner.eyebrow"),
  "drop.heading": "banner.title",
  "drop.date": optional("custom.drop-date"),
  "drop.line": optional("banner.line"),
  "drop.button": optional("banner.cta"),
  "drop.image": "photos.banner",
  "drop.image_alt": "banner.alt",
  "gallery.heading": optional("lookbook.line"),
  ...Object.fromEntries(
    range(Math.min(STUDIO_PHOTOS, KIT_COUNTS.lookbook)).flatMap((i) => [
      [`gallery.photo.${i}.image`, optional(`photos.lookbook.${i}`)],
      [`gallery.photo.${i}.image_alt`, optional(`custom.studio-alt-${i + 1}`)],
    ]),
  ),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
