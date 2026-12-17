/**
 * Hindam's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the copy
 * lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a formal menswear shopper's walk (what kind of piece,
 * what just arrived, what to wear for the occasion, more new pieces, the
 * details that finish a suit, one kind in full, news by letter):
 *   1. hero          full photo at screen height, bleed, the words at the start: the rail of suits on wooden hangers
 *   2. collections   the kinds as a ledger of huge names, the first one as a large tile beside them
 *   3. products      the four newest (journey), kit grid, overlay cards: the name and price on the 3:4 photo
 *   4. occasions     THE OCCASION BOARD, the signature (sections/occasions.ts): four looks on the charcoal band, each a
 *                    photo with a swing tag, its pieces as a list and a link to its category (photo-led break)
 *   5. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   6. banner        a card over the wide photo of the tailor's table (photo-led break)
 *   7. products-category-carousel   the store's 4th category (dress trousers), three across (library)
 *   8. newsletter    the sign-up as a letter on the canvas band, last; the tape footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts); the board's heading rises word by word.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { headerSection } from "../kit/sections/header";
import { heroFull } from "../kit/sections/hero-full";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { tapeFooter } from "./sections/footer";
import { OCCASION_LOOKS, occasions } from "./sections/occasions";
import { HINDAM_KEY, RADIUS } from "./theme";

const section = kitSections(HINDAM_KEY);
const lib = themeLib(HINDAM_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("minimal"), { show_wishlist: true });
/** The theme's own footer: the charcoal under a strip of tape-measure ticks (`sections/footer.ts`). */
export const FOOTER = tapeFooter();

export const HOME: readonly ThemeSection[] = [
  // The rail of suits fills the first screen; the words sit at its foot, at the start.
  section("hero", heroFull(), { link: SHOP, media: "image", align: "start", height: "screen", frame: "bleed", tone: "dark" }),
  // The kinds as huge names, ruled like an order book; the first one as a large tile beside them (above them on a phone).
  section("collections", collectionList(), { link: SHOP, style: "big", lead: "tile", show_count: false, categories: { source: "all", limit: 6 } }),
  // Its items and link follow the journey (`primary` in index.ts). The name and price sit on the 3:4 photo.
  section("products", productsGrid(), { card_style: "overlay", photo_ratio: "portrait" }),
  // The signature: its looks' categories are the store's first four (the section's default list); the copy from the content.
  section("occasions", occasions(), { tone: "ink", motion_entrance: "words" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("قطع أخرى وصلت حديثًا", "More new pieces"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "overlap", ratio: "landscape", tone: "page", button_style: "solid" }),
  // The store's 4th category (dress trousers in the demo), three across: none of them is in either grid (the row rule).
  // Never past the 4th: a store with fewer categories would get an empty row.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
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
 * - the full hero takes the wide photo and, on a phone, the tall one;
 * - the category line is optional;
 * - the occasion board is the kit's `features` group: its eyebrow, title and
 *   line, its four items as the four looks (the item's title is the occasion,
 *   its line the pieces, its alt the photo's description; all optional, so a
 *   look a pack lacks hides) and the four features photos as the looks'
 *   photos (a pack without them gets its tiles, the categories' own photos);
 *   the word before each category name is the theme's own `custom` slot;
 * - the banner's eyebrow is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "occasions.eyebrow": optional("features.eyebrow"),
  "occasions.heading": "features.title",
  "occasions.line": optional("features.line"),
  ...Object.fromEntries(
    range(Math.min(OCCASION_LOOKS, KIT_COUNTS.features)).flatMap((i) => [
      [`occasions.look_${i + 1}_title`, optional(`features.items.${i}.title`)],
      [`occasions.look_${i + 1}_pieces`, optional(`features.items.${i}.line`)],
      [`occasions.look_${i + 1}_alt`, optional(`features.items.${i}.alt`)],
      [`occasions.look_${i + 1}_image`, optional(`photos.features.${i}`)],
    ]),
  ),
  "occasions.cta": optional("custom.occasions-cta"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
