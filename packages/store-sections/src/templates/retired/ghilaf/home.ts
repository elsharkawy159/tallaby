/**
 * Ghilaf's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the copy
 * lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a case shopper's walk (what kinds there are, what just
 * arrived, which phone they have and where its cases are, one kind in full,
 * the straps, more new products, news by letter):
 *   1. hero          editorial `poster`: the eyebrow pill, a wide flat lay of cases with a round sticker on its edge,
 *                    then the giant heading beside the line and the button
 *   2. collections   the seven categories as tall tiles with the names on cards (a grid; a sideways rail on a phone)
 *   3. products      the four newest (journey), kit grid, `centered` cards: the case whole in a white 3:4 window,
 *                    the name and price centred under it, an outlined pill
 *   4. finder        PICK YOUR PHONE, the signature (sections/finder.ts): phone outlines drawn in CSS, each a link to
 *                    the Nth category the seller picks (the store's first three by default), model chips when the
 *                    seller picks them, and a photo of cases beside them (photo-led break)
 *   5. products-category-carousel   the store's 4th category (straps and charms), three across (library)
 *   6. banner        the words on a berry panel with the straps photo rising out of it (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   8. newsletter    the words beside the form on a light berry card, last; the sticker footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts); the finder's heading rises word by word.
 * No React here.
 */
import { L } from "../../../designs/_kit";
import type { LiquidPage } from "../../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../../kit/bind";
import { kitSections } from "../../kit/compose";
import { aboutPage } from "../../kit/sections/about-page";
import { collectionGrid } from "../../kit/sections/collection-grid";
import { contactPage } from "../../kit/sections/contact-page";
import { faqPage } from "../../kit/sections/faq-page";
import { headerSection } from "../../kit/sections/header";
import { heroEditorial } from "../../kit/sections/hero-editorial";
import { newsletter } from "../../kit/sections/newsletter";
import { productsGrid } from "../../kit/sections/products-grid";
import { story } from "../../kit/sections/story";
import { themeLib, type ThemeSection } from "../../kit/theme";
import { finder } from "./sections/finder";
import { stickerFooter } from "./sections/footer";
import { GHILAF_KEY, RADIUS } from "./theme";

const section = kitSections(GHILAF_KEY);
const lib = themeLib(GHILAF_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
/** The theme's own footer: a sticker sheet on the brand colour (`sections/footer.ts`). */
export const FOOTER = stickerFooter();

/** The finder's tiles the theme labels: the demo's three case categories (large, compact, foldable). */
export const FINDER_LABELS = 3;

export const HOME: readonly ThemeSection[] = [
  // The eyebrow pill, the wide flat lay with the sticker on its edge, then the giant heading beside the line and button.
  section("hero", heroEditorial(), { layout: "poster", tone: "page", link: NEW }),
  // Seven tall tiles, the names on cards: four across on a computer, a sideways rail on a phone.
  section("collections", collectionGrid({ columns: 4 }), {
    link: SHOP, layout: "grid-rail", columns: 4, shape: "tall", label: "card", categories: { source: "all", limit: 8 },
  }),
  // Its items and link follow the journey (`primary` in index.ts). Centred cards with the case whole in a white 3:4 window.
  section("products", productsGrid(), { card_style: "centered", photo_ratio: "portrait", wishlist: true }),
  // The signature: its tiles link to the store's first three categories (the section's default list); the copy from the content.
  section("finder", finder(), { tone: "page", motion_entrance: "words" }),
  // The store's 4th category (straps and charms in the demo), three across: none of them is in either grid (the row rule).
  // The 4th at most, so a store with only four categories still fills the row.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "inset", tone: "page", button_style: "solid" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("منتجات أخرى وصلت حديثًا", "More new arrivals"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "tint", frame: "card" }),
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
 * - the poster hero: the kit hero slots without a phone crop (the poster
 *   frames the wide photo itself), the eyebrow optional, and the round
 *   sticker's three lines the theme's own `custom` slots (optional: with no
 *   big word the sticker hides);
 * - the category line is optional;
 * - the finder: every word and its photo are the theme's own `custom` slots,
 *   all optional, so a pack without them shows the section's defaults hidden
 *   and the tiles labelled with the categories' own names;
 * - the banner's eyebrow is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.sticker_top": optional("custom.hero-sticker-top"),
  "hero.sticker_big": optional("custom.hero-sticker-big"),
  "hero.sticker_bottom": optional("custom.hero-sticker-bottom"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "finder.heading": optional("custom.finder-title"),
  "finder.line": optional("custom.finder-line"),
  "finder.cta": optional("custom.finder-cta"),
  ...Object.fromEntries(range(FINDER_LABELS).map((i) => [`finder.tile_${i + 1}_label`, optional(`custom.finder-tile-${i + 1}`)])),
  "finder.models_heading": optional("custom.finder-models"),
  "finder.image": optional("photos.custom.finder"),
  "finder.image_alt": optional("custom.finder-alt"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
