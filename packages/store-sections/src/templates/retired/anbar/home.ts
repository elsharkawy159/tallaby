/**
 * Anbar's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the
 * copy lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a perfume shopper's walk (which scent family, what
 * just arrived, what else the trade sells, one family in full, a scent to
 * give, more new bottles, news by letter):
 *   1. hero          editorial `beside` on the cognac band: the huge kufi title, the bottle as a framed print
 *   2. collections   THE SCENT BOARD, the signature (sections/scent-board.ts): the store's categories as arched
 *                    niches, each family's key notes under its name
 *   3. products      the four newest (journey), kit grid, shelf cards on the 3:4 alabaster stage, headings centred
 *   4. story         bakhoor and oils, a card over the wide photo, on the smoke-dark band (photo-led break)
 *   5. products-category-carousel   the store's 4th category (warm scents), three across (library)
 *   6. banner        a scent to give: the photo rising out of a cognac panel (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. newsletter    a letter on the sandalwood band, last; the ruled line footer closes the page
 * Motion comes from the theme's level (`motionLevel: "cinematic"`, index.ts).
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
import { contactPage } from "../../kit/sections/contact-page";
import { faqPage } from "../../kit/sections/faq-page";
import { footerSection } from "../../kit/sections/footer";
import { headerSection } from "../../kit/sections/header";
import { heroEditorial } from "../../kit/sections/hero-editorial";
import { newsletter } from "../../kit/sections/newsletter";
import { productsGrid } from "../../kit/sections/products-grid";
import { story } from "../../kit/sections/story";
import { themeLib, type ThemeSection } from "../../kit/theme";
import { scentBoard } from "./sections/scent-board";
import { ANBAR_KEY, RADIUS } from "./theme";

const section = kitSections(ANBAR_KEY);
const lib = themeLib(ANBAR_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("line");

/** The families the demo board lists, in the demo's category order (their names and notes are copy: demo.ts). */
export const FAMILY_COUNT = 5;

export const HOME: readonly ThemeSection[] = [
  // The title is the picture: very large on the cognac band, the bottle beside it as a framed print.
  section("hero", heroEditorial({ media: "beside" }), { layout: "beside", tone: "brand", link: SHOP }),
  // The signature: every category as an arched niche, five in a row on a computer, swiped on a phone.
  section("collections", scentBoard(), { link: SHOP, columns: FAMILY_COUNT, categories: { source: "all", limit: FAMILY_COUNT } }),
  // Its items and link follow the journey (`primary` in index.ts). Shelf cards on the 3:4 alabaster stage.
  section("products", productsGrid(), { card_style: "shelf", photo_ratio: "portrait", align: "center", all_position: "foot" }),
  // Bakhoor and oils: the words on a card over the wide photo, on the dark band.
  section("story", story({ mediaSide: "start" }), { link: SHOP, layout: "overlap", ratio: "landscape", button_style: "outline", section_tone: "dark" }),
  // The store's 4th category (warm scents in the demo), three across: none of them is in either grid (the row rule).
  // The 4th at most, so a store with only four categories still fills the row.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "start" }), { link: SHOP, layout: "inset", ratio: "portrait", tone: "brand", media_side: "start" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("منتجات أخرى وصلت حديثًا", "More new arrivals"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "shelf", frame: "band" }),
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
 * - the editorial hero shows one photo, the tall one (4:5, like its frame);
 * - the board's heading is the kit's category heading; its `family` blocks
 *   read the theme's own `custom.family-N-name` and `-notes` slots, all
 *   optional (a pack without them shows the categories with no notes);
 * - the story's eyebrow is optional;
 * - the banner's eyebrow is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.tall",
  "hero.image_alt": "hero.alt",
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...Object.fromEntries(
    range(FAMILY_COUNT).flatMap((i) => [
      [`collections.family.${i}.name`, optional(`custom.family-${i + 1}-name`)],
      [`collections.family.${i}.notes`, optional(`custom.family-${i + 1}-notes`)],
    ]),
  ),
  ...productsBinds(),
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
