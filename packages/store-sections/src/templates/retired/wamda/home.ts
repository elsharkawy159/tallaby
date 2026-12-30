/**
 * Wamda's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the copy
 * lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a charging shopper's walk (what kind of thing, which
 * connector their device has, what just arrived, power banks, cables, more
 * new things, news by letter):
 *   1. hero          editorial `inline`: the heading is the picture, two capsule photos of cable ends inside its line
 *   2. collections   the kinds as a category list: the first as a big tile beside ruled rows with small photos
 *   3. connectors    THE CONNECTOR BOARD, the signature (sections/connectors.ts): five port faces drawn in the accent
 *                    colour on the graphite band, each on its cable down to its name and on to its category; device chips
 *   4. products      the four newest (journey), kit grid, shelf cards: a grey panel, the packshot whole on its white 3:4 stage, a copper pill
 *   5. banner        two-tone: the words on the copper half, the power banks photo on the other (photo-led break)
 *   6. products-category-carousel   the store's 4th category (power banks), three across (library)
 *   7. story         cables on a desk tray beside their words, on the insulation grey (photo-led break)
 *   8. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   9. newsletter    a split sign-up on a rounded grey card, last; the socket footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts); the board's heading rises word by word and
 * only the banner drifts. No React here.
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
import { headerSection } from "../../kit/sections/header";
import { heroEditorial } from "../../kit/sections/hero-editorial";
import { newsletter } from "../../kit/sections/newsletter";
import { productsGrid } from "../../kit/sections/products-grid";
import { story } from "../../kit/sections/story";
import { themeLib, type ThemeSection } from "../../kit/theme";
import { CONNECTOR_TILES, DEVICE_CHIPS, connectors } from "./sections/connectors";
import { portFooter } from "./sections/footer";
import { RADIUS, WAMDA_KEY } from "./theme";

const section = kitSections(WAMDA_KEY);
const lib = themeLib(WAMDA_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
/** The theme's own footer: a strip of drawn sockets over the cable graphite (`sections/footer.ts`). */
export const FOOTER = portFooter();

export const HOME: readonly ThemeSection[] = [
  // The heading is the picture: three parts, two capsule photos of cable ends set inside the line, on the page.
  section("hero", heroEditorial(), { layout: "inline", tone: "page", link: SHOP }),
  // Six kinds: the first as a big tile with its name on a plate, the rest as ruled rows with a small photo and a count.
  section("collections", collectionList(), { link: SHOP, style: "rows", lead: "tile", columns: 1, show_count: true, tone: "page", categories: { source: "all", limit: 6 } }),
  // The signature: its tiles look through all of the store's categories (the section's default list) for their names.
  section("connectors", connectors(), { tone: "ink", motion_entrance: "words" }),
  // Its items and link follow the journey (`primary` in index.ts). Shelf cards: the 3:4 white stage (theme.ts) on a grey panel.
  section("products", productsGrid(), { card_style: "shelf", photo_ratio: "portrait" }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "two-tone", media_side: "end", button_style: "solid" }),
  // The store's 4th category (power banks in the demo), three across: none of them is in either grid (the row rule).
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  // Still on purpose: one drifting photo (the banner) is enough.
  section("story", story({ mediaSide: "start" }), { link: SHOP, layout: "split", ratio: "landscape", tone: "shelf", media_side: "start", button_style: "link", motion_entrance: "reveal" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("منتجات أخرى وصلت حديثًا", "More new arrivals"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "shelf", frame: "card" }),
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
 * - the inline hero: the kit hero slots for its first part, line and button,
 *   its first capsule the wide hero photo; the two other parts of the heading
 *   and the second capsule are the theme's own `custom` slots (optional, so a
 *   content without them shows a one-part heading with one capsule);
 * - the category line is optional;
 * - the connector board: its heading, line, the five connectors' names and
 *   lines and the four devices are the theme's own `custom` slots, all
 *   optional (a tile or chip with no name hides); the shapes and icons are
 *   the section's defaults, the store's categories its default list;
 * - the eyebrows of the banner and the story are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.heading": "hero.title",
  "hero.heading_mid": optional("custom.hero-mid"),
  "hero.heading_end": optional("custom.hero-end"),
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  "hero.image_2": optional("photos.custom.hero-cap-2"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  "connectors.heading": optional("custom.connectors-title"),
  "connectors.line": optional("custom.connectors-line"),
  ...Object.fromEntries(
    range(CONNECTOR_TILES).flatMap((i) => [
      [`connectors.label_${i + 1}`, optional(`custom.connector-${i + 1}`)],
      [`connectors.line_${i + 1}`, optional(`custom.connector-${i + 1}-line`)],
    ]),
  ),
  "connectors.devices_heading": optional("custom.devices-title"),
  ...Object.fromEntries(range(DEVICE_CHIPS).map((i) => [`connectors.device_${i + 1}_label`, optional(`custom.device-${i + 1}`)])),
  ...productsBinds(),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
