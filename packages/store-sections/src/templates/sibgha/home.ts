/**
 * Sibgha's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, lists, colours, the form kind): the
 * copy lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a basics shopper's walk from a phone (what is here,
 * which cut, what is new, which colour, one cut up close, plain pieces cut
 * wide, what people choose, keep in touch):
 *   1. hero          full-bleed wide banner: the rail of hoodies in a concrete studio, the words at the bottom start
 *                    on the scrim; it pushes in as the page scrolls (the one cinematic moment); a tall phone crop
 *   2. collections   four tall tiles, the name and count in a row under each, the heading in a column at the start
 *   3. products      THE DROP (bespoke `sections/drop.ts`): the newest four as oversized flat-lays in a sideways row
 *                    on the violet band, a huge heading that rises word by word, an "everything new" end tile
 *   4. colours       THE COLOUR WALL (bespoke `sections/colours.ts`): folded tees by colour across the page, ten dye
 *                    swatches under it, each one searching the shop for its colour (photo-led break)
 *   5. products-category-carousel   the store's 4th category, three products (library)
 *   6. story         two-tone: the violet half with the words, the folded hoodie half (photo-led break)
 *   7. products-grid the library grid: the four most ordered, none of the drop's
 *   8. newsletter    a huge heading between two hairlines, last; the label footer closes the page
 * No promises section: the four trust lines would repeat the FAQ, and the page stays short on a phone.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds,
  type Bind,
} from "../kit/bind";
import { kitSections, type KitBlock } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { headerSection } from "../kit/sections/header";
import { heroFull } from "../kit/sections/hero-full";
import { newsletter } from "../kit/sections/newsletter";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { colourWall } from "./sections/colours";
import { drop } from "./sections/drop";
import { labelFooter } from "./sections/footer";
import { RADIUS, SIBGHA_KEY } from "./theme";

const section = kitSections(SIBGHA_KEY);
const lib = themeLib(SIBGHA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"), { show_wishlist: true });
/** The theme's own footer: the store's name on a woven label, on the ink colour (`sections/footer.ts`). */
export const FOOTER = labelFooter();

/**
 * The colour wall's swatches: the colours of the photo's cubbies, in its order. Each searches the shop for its
 * Arabic name (a store's product names carry their colour; the seller can point a swatch anywhere). Colour names
 * name no trade, so they stay with every pack (`NEUTRAL`).
 */
export const SWATCHES: readonly { color: string; name: { ar: string; en: string } }[] = [
  { color: "#161519", name: L("أسود", "Black") },
  { color: "#4a4a4f", name: L("فحمي", "Charcoal") },
  { color: "#b9b8b4", name: L("رمادي", "Grey") },
  { color: "#f7f6f2", name: L("أبيض", "White") },
  { color: "#d9c9a8", name: L("بيج", "Beige") },
  { color: "#c8581f", name: L("برتقالي", "Orange") },
  { color: "#c0262c", name: L("أحمر", "Red") },
  { color: "#6a2fc0", name: L("بنفسجي", "Violet") },
  { color: "#1f4fbf", name: L("أزرق", "Blue") },
  { color: "#5a6236", name: L("زيتي", "Olive") },
];

const swatchBlocks: readonly KitBlock[] = SWATCHES.map(({ color, name }) => ({
  type: "swatch",
  settings: { color, name, link: `${SHOP}?search=${encodeURIComponent(name.ar)}` },
}));

/**
 * Motion: the theme's level is `cinematic` (index.ts; `MOTION_LEVEL_RULES` sets every kit body section this file
 * leaves alone). Three sections set their own: the hero pushes in (zoom; the level would fade its words out
 * instead), with its words on screen at load; the drop's heading rises word by word.
 */
export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, align: "start", height: "banner", frame: "bleed", tone: "dark", motion_scroll: "zoom" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "tall", label: "row", head: "start", show_count: true, categories: { source: "all", limit: 4 } }),
  // Its items and link follow the journey (`primary` in index.ts): the newest four.
  section("products", drop(), { tone: "brand", size: "large", motion_entrance: "words" }),
  section("colours", colourWall(), { link: SHOP, layout: "stack" }, swatchBlocks),
  // The store's 4th category, three across (the row rule: every demo category holds three products). In the demo it
  // holds none of the drop's or the library grid's products.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("story", story({ mediaSide: "end" }), { link: SHOP, layout: "two-tone", tone: "brand", media_side: "end", button_style: "outline" }),
  // The four most ordered: never one of the drop's newest four in the demo. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", limit: 4 }],
    text: { "وصل حديثًا": L("الأكثر طلبًا", "Most ordered"), "أحدث المنتجات في المتجر.": L("القطع التي يختارها العملاء أكثر.", "The pieces customers choose most.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "page", frame: "ruled" }),
];

/** Words this theme writes itself that name no trade, so they stay with every pack: shop labels and colour names. */
export const NEUTRAL: readonly string[] = [
  "products-grid.text.وصل حديثًا",
  "products-grid.text.أحدث المنتجات في المتجر.",
  ...SWATCHES.map((_, i) => `colours.swatch.${i}.name`),
];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero takes the content's eyebrow when it has one, and the tall phone crop;
 * - the category line is optional;
 * - the drop (placed as `products`) takes the kit's main-products slots, its eyebrow optional;
 * - the colour wall takes the kit's banner slots and photo (a pack's wide banner photo suits it);
 * - the About photo is the content's own (`photos.about`), else the story's.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.eyebrow": optional("products.primary.eyebrow"),
  "colours.eyebrow": optional("banner.eyebrow"),
  "colours.heading": "banner.title",
  "colours.line": optional("banner.line"),
  "colours.button": "banner.cta",
  "colours.image": "photos.banner",
  "colours.image_alt": "banner.alt",
  ...storyBinds(),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
