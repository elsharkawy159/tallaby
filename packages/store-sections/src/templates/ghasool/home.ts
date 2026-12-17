/**
 * Ghasool's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind, the
 * category list the ingredient tiles open): the copy lives in `CONTENT`
 * (demo.ts) and reaches a section only through `BIND`.
 *
 * Home, eight sections, a natural-care shopper's walk (the bars on their rack,
 * what kinds the shop has, what just arrived, what it is made of and where to
 * find it, one kind in full, the rack again, more new pieces, news by letter):
 *   1. hero          editorial `poster` on the page: a pill line, the wide rack photo with the gold seal on its edge,
 *                    then the huge kufi title beside the line and the button
 *   2. collections   the four kinds as tinted panels of uneven widths, each with a small "Shop now"
 *   3. products      the four newest (journey), kit grid, shelf cards on rose clay, a square white photo
 *   4. press         INGREDIENT PRESS, the signature (sections/press.ts): four stamped photos on soap-bar tiles, each
 *                    opening the store's category in its place, then how a bar is made on the plum band (photo-led break)
 *   5. products-category-carousel   the store's 4th category (clay and loofahs), three across (library)
 *   6. banner        the rack again, wide, the words on a card over its corner (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   8. newsletter    a slim strip on a rose-clay card, last; the stamp footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts).
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { headerSection } from "../kit/sections/header";
import { heroEditorial } from "../kit/sections/hero-editorial";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { stampFooter } from "./sections/footer";
import { ingredientPress, PRESS_STEPS, PRESS_TILES } from "./sections/press";
import { GHASOOL_KEY, RADIUS } from "./theme";

const section = kitSections(GHASOOL_KEY);
const lib = themeLib(GHASOOL_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("centered"));
/** The theme's own footer: the store's name pressed into a bar of soap, on the rose clay (`sections/footer.ts`). */
export const FOOTER = stampFooter();

/** How many categories the press lists, in order: tile N opens the Nth (the store's own; a tile past the last has no link). */
export const PRESS_LIST = { source: "all", limit: 5 } as const;

export const HOME: readonly ThemeSection[] = [
  // The rack is the picture, the kufi title under it is the store's voice; the seal names the three kinds.
  section("hero", heroEditorial(), { layout: "poster", tone: "page", link: SHOP }),
  // Every kind of product as a tinted panel, 2 + 3 and 3 + 2 wide on a computer, stacked on a phone.
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "panels", categories: { source: "all", limit: 4 } }),
  // Its items and link follow the journey (`primary` in index.ts). Shelf cards: the white square on rose clay.
  section("products", productsGrid(), { card_style: "shelf", photo_ratio: "square" }),
  // The signature: tile N opens the store's Nth category (kept on apply: it lists them); the copy and photos from the content.
  section("press", ingredientPress(), { categories: PRESS_LIST }),
  // The store's 4th category (clay and loofahs in the demo), three across: none of them is in either grid (the row rule).
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "overlap", tone: "page", button_style: "solid" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("منتجات أخرى وصلت حديثًا", "More new products"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "shelf", frame: "card" }),
];

/** Generic shop words this theme writes over a library design or a kit default: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = [
  "products-grid.text.وصل حديثًا",
  "products-grid.text.أحدث المنتجات في المتجر.",
];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the poster hero shows one photo, the wide one (16:9, 4:3 on a phone); its
 *   pill line and the seal's three lines are optional (no seal word: no seal);
 * - the category line is optional; the panels' "Shop now" is the theme's own
 *   generic custom slot, optional;
 * - the press reads the theme's own `custom.press-*` slots and
 *   `photos.custom.press-N`, all optional: a pack without them draws no press
 *   (the section hides with no tile and no step), while its category list is
 *   the store's own;
 * - the banner's eyebrow is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.sticker_top": optional("custom.seal-top"),
  "hero.sticker_big": optional("custom.seal-word"),
  "hero.sticker_bottom": optional("custom.seal-bottom"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  "collections.cta": optional("custom.panel-cta"),
  ...productsBinds(),
  "press.heading": optional("custom.press-title"),
  "press.line": optional("custom.press-line"),
  ...Object.fromEntries(
    range(PRESS_TILES).flatMap((i) => [
      [`press.ing_${i + 1}_image`, optional(`photos.custom.press-${i + 1}`)],
      [`press.ing_${i + 1}_title`, optional(`custom.press-${i + 1}-title`)],
      [`press.ing_${i + 1}_line`, optional(`custom.press-${i + 1}-line`)],
    ]),
  ),
  "press.steps_heading": optional("custom.steps-title"),
  ...Object.fromEntries(
    range(PRESS_STEPS).flatMap((i) => [
      [`press.step_${i + 1}_title`, optional(`custom.step-${i + 1}-title`)],
      [`press.step_${i + 1}_line`, optional(`custom.step-${i + 1}-line`)],
    ]),
  ),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
