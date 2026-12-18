/**
 * Liwan's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the copy
 * lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a traditional menswear shopper's walk (what kind of
 * garment, what just arrived, what to wear for Friday, Eid and the season,
 * more new pieces, the cloth up close, one kind in full, which cut and which
 * cloth, news by letter):
 *   1. hero          split on the brass panel, the photo in a tall arch at the start: galabeyas on a rail in a courtyard
 *   2. collections   the kinds, three across in tall photos, the heading a column at the start on a computer
 *   3. products      the four newest (journey), kit grid, framed cards: each garment whole on the sand stage, 3:4
 *   4. seasons       THE SEASON BOARD, signature (sections/seasons.ts): Friday, Eid, summer, winter as four arched
 *                    photos on the sand, each with its pieces and a link to its category (photo-led break)
 *   5. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   6. banner        two-tone: the words on a sand half, folded galabeyas on a bench in the other (photo-led break)
 *   7. products-category-carousel   the store's 4th category (shawls and caps), three across (library)
 *   8. cut-guide     THE CUT AND CLOTH GUIDE, signature (sections/cut-guide.ts): the Egyptian cut, the Gulf cut and
 *                    the kaftan as line drawings linked to their categories, cotton, linen and wool as weave swatches
 *   9. newsletter    the sign-up centred between two hairlines, last; the lattice footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts); the board's heading rises word by word.
 * No React here.
 */
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { L } from "../../designs/_kit";
import { cutGuide, GUIDE_CUTS, GUIDE_FABRICS } from "./sections/cut-guide";
import { latticeFooter } from "./sections/footer";
import { SEASON_LOOKS, seasons } from "./sections/seasons";
import { LIWAN_KEY, RADIUS } from "./theme";

const section = kitSections(LIWAN_KEY);
const lib = themeLib(LIWAN_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
/** The theme's own footer: the indigo under a band of lattice (`sections/footer.ts`). */
export const FOOTER = latticeFooter();

export const HOME: readonly ThemeSection[] = [
  // The brass panel with the courtyard rail in a tall arch at the start; the words beside it (under it on a phone).
  section("hero", heroSplit({ mediaSide: "start" }), { link: SHOP, media_side: "start", frame: "panel", tone: "brand", image_shape: "arch" }),
  // The kinds, three across in tall photos, the names under them; on a computer the heading is a column at the start.
  section("collections", collectionGrid({ columns: 3 }), {
    link: SHOP, layout: "grid", columns: 3, shape: "tall", label: "below", align: "start", head: "start", show_count: false, categories: { source: "all", limit: 6 },
  }),
  // Its items and link follow the journey (`primary` in index.ts). Each garment whole, head to hem, on the sand stage.
  section("products", productsGrid(), { card_style: "framed", photo_ratio: "stage", align: "start", all_position: "foot" }),
  // The signature: its looks' categories are the store's first four (the section's default list); the copy from the content.
  section("seasons", seasons(), { tone: "shelf", motion_entrance: "words" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("قطع أخرى وصلت حديثًا", "More new pieces"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "two-tone", ratio: "landscape", tone: "shelf", button_style: "solid" }),
  // The store's 4th category (shawls and caps in the demo), three across: none of them is in either grid (the row rule).
  // Never past the 4th: a store with fewer categories would get an empty row.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  // The second signature: its cuts' categories are the store's first three (the section's default list).
  section("cut-guide", cutGuide(), { tone: "page" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", tone: "page", frame: "ruled" }),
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
 * - the split hero takes the hero photo in its arch (no phone crop: the arch
 *   is the same shape on every screen), its eyebrow optional;
 * - the category line is optional;
 * - the season board is the kit's `features` group: its eyebrow, title and
 *   line, its four items as the four looks (the item's title is the occasion
 *   or season, its line the pieces, its alt the photo's description; all
 *   optional, so a look a pack lacks hides) and the four features photos as
 *   the looks' photos (a pack without them gets its categories' photos); the
 *   word before each category name is the theme's own `custom` slot;
 * - the cut and cloth guide reads the theme's own `custom` slots, all
 *   optional: a cut or cloth a pack doesn't name hides, and the guide draws
 *   nothing with none;
 * - the banner's eyebrow is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "seasons.eyebrow": optional("features.eyebrow"),
  "seasons.heading": "features.title",
  "seasons.line": optional("features.line"),
  ...Object.fromEntries(
    range(Math.min(SEASON_LOOKS, KIT_COUNTS.features)).flatMap((i) => [
      [`seasons.look_${i + 1}_title`, optional(`features.items.${i}.title`)],
      [`seasons.look_${i + 1}_pieces`, optional(`features.items.${i}.line`)],
      [`seasons.look_${i + 1}_alt`, optional(`features.items.${i}.alt`)],
      [`seasons.look_${i + 1}_image`, optional(`photos.features.${i}`)],
    ]),
  ),
  "seasons.cta": optional("custom.seasons-cta"),
  "cut-guide.heading": optional("custom.guide-title"),
  "cut-guide.line": optional("custom.guide-line"),
  "cut-guide.cta": optional("custom.guide-cta"),
  ...Object.fromEntries(
    range(GUIDE_CUTS).flatMap((i) => [
      [`cut-guide.cut_${i + 1}_name`, optional(`custom.cut-${i + 1}-name`)],
      [`cut-guide.cut_${i + 1}_note`, optional(`custom.cut-${i + 1}-note`)],
    ]),
  ),
  "cut-guide.fabrics_title": optional("custom.cloths-title"),
  ...Object.fromEntries(
    range(GUIDE_FABRICS).flatMap((i) => [
      [`cut-guide.fabric_${i + 1}_name`, optional(`custom.cloth-${i + 1}-name`)],
      [`cut-guide.fabric_${i + 1}_note`, optional(`custom.cloth-${i + 1}-note`)],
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
