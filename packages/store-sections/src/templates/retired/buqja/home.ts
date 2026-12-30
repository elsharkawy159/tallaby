/**
 * Buqja's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the copy
 * lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a gift shopper's walk (what kind of piece, what just
 * arrived, which occasion and where its pieces are, one kind in full, the
 * worktable, more new pieces, news by letter):
 *   1. hero          split on the brand colour: the half-open box on a kraft stage at the start, a pale tag on it
 *   2. collections   the six kinds: a title column, landscape tiles, each name in a row with an arrow
 *   3. products      the four newest (journey), kit grid, kraft shelf cards, pieces whole on the white 4:5 stage
 *   4. occasions     THE OCCASION BOARD, the signature (sections/occasions.ts): five occasions as tagged scene
 *                    photos, each linked to its category, staggered like tags on a board
 *   5. products-category-carousel   the store's 4th category (candles), three across (library)
 *   6. banner        the worktable: a wide photo with a card over it (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   8. newsletter    a letter on the kraft shelf, signed with the store's name, last; the ribbon footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts); the occasion board's heading rises word
 * by word. No React here.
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
import { heroSplit } from "../../kit/sections/hero-split";
import { newsletter } from "../../kit/sections/newsletter";
import { productsGrid } from "../../kit/sections/products-grid";
import { story } from "../../kit/sections/story";
import { themeLib, type ThemeSection } from "../../kit/theme";
import { ribbonFooter } from "./sections/footer";
import { OCCASION_TILES, occasions } from "./sections/occasions";
import { BUQJA_KEY, RADIUS } from "./theme";

const section = kitSections(BUQJA_KEY);
const lib = themeLib(BUQJA_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
/** The theme's own footer: a twine ribbon and bow across the top of the brand colour (`sections/footer.ts`). */
export const FOOTER = ribbonFooter();

export const HOME: readonly ThemeSection[] = [
  // The wrapping table: the plum band, the box on a kraft stage at the start, a tag (a light plum tint) hanging on its corner.
  section("hero", heroSplit({ mediaSide: "start" }), { link: NEW, media_side: "start", frame: "bleed", tone: "brand", image_shape: "stage" }),
  // Six kinds: the title in its own column from 1000px, landscape tiles three across, each name in a row with an arrow.
  section("collections", collectionGrid({ columns: 3 }), { link: SHOP, layout: "grid", columns: 3, shape: "landscape", label: "row", head: "start", categories: { source: "all", limit: 6 } }),
  // Its items and link follow the journey (`primary` in index.ts). Kraft shelf cards on the white 4:5 stage (theme.ts).
  section("products", productsGrid(), { card_style: "shelf", photo_ratio: "stage" }),
  // The signature: its occasion categories are the store's first five (the section's default list); the copy from the content.
  section("occasions", occasions(), { tone: "page", motion_entrance: "words" }),
  // The store's 4th category (candles in the demo), three across: none of them is in either grid (the row rule).
  // The 4th at most, so a store with only four categories still fills the row.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "overlap", tone: "page", media_side: "end", button_style: "outline" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("قطع أخرى وصلت حديثًا", "More new arrivals"), "أحدث المنتجات في المتجر.": L("قطع أخرى وصلت إلى المتجر.", "More pieces that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "shelf", frame: "card" }),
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
 * - the split hero has no phone crop (its photo sits on a square stage); its
 *   hanging tag is the theme's own `custom` slots, optional (a pack without them
 *   shows no tag);
 * - the category line is optional;
 * - the occasion board is the theme's own `custom` slots, all optional: its
 *   eyebrow, title, line and link word, the five occasion names and their
 *   photos (`photos.custom.occasion-N`; a pack without them gets each
 *   category's own photo, and an occasion with no name hides);
 * - the banner's eyebrow is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.tag_kicker": optional("custom.hero-tag-kicker"),
  "hero.tag_title": optional("custom.hero-tag-title"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "occasions.eyebrow": optional("custom.occasions-eyebrow"),
  "occasions.heading": optional("custom.occasions-title"),
  "occasions.line": optional("custom.occasions-line"),
  "occasions.cta": optional("custom.occasions-cta"),
  ...Object.fromEntries(
    range(OCCASION_TILES).flatMap((i) => [
      [`occasions.occasion_${i + 1}_title`, optional(`custom.occasion-${i + 1}`)],
      [`occasions.occasion_${i + 1}_image`, optional(`photos.custom.occasion-${i + 1}`)],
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
