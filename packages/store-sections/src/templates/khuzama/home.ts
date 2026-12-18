/**
 * Khuzama's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the copy
 * lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a boutique shopper's walk from an Instagram link on a
 * phone (what this shop sells, which kind of piece, what just arrived, the
 * week's new pieces with the owner's note, who runs the shop, the skirts and trousers,
 * the shop's rail, what people choose most, news by letter):
 *   1. hero          split on the soft colour, edge to edge: the words on the rose-mist half, one blouse on a wooden
 *                    hanger on a rounded square stage on the page half (Romana's split hero)
 *   2. collections   five tall tiles, each name on a small card; a swipe row on a phone
 *   3. products      the newest four (journey), kit grid, overlay cards on square photos
 *   4. rail          THE WEEK'S RAIL, the signature (sections/week-rail.ts): a huge heading, the occasion chips, a tall
 *                    photo with the seller's note pinned over its foot, then the next six newest as tall editorial
 *                    cards in one sideways row (photo-led); its heading rises word by word, its photo drifts
 *   5. story         the founder's story beside a flat-lay, on the rose-mist band (photo-led break)
 *   6. products-category-carousel   the store's 4th category (skirts and trousers), three across (library)
 *   7. banner        the boutique rail by a window, the words on a card over it (photo-led break)
 *   8. products-grid the library grid: the four most ordered, none of the others' products
 *   9. newsletter    a huge heading beside the form on the light brand tint, last; the arched footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds,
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
import { archFooter } from "./sections/footer";
import { RAIL_CHIPS, weekRail } from "./sections/week-rail";
import { KHUZAMA_KEY, RADIUS } from "./theme";

const section = kitSections(KHUZAMA_KEY);
const lib = themeLib(KHUZAMA_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
/** The theme's own footer: the brand colour under a shallow arch, everything centred (`sections/footer.ts`). */
export const FOOTER = archFooter();

/**
 * Motion: the theme's level is `refined` (index.ts; `MOTION_LEVEL_RULES` sets every kit body section this file leaves
 * alone: the hero's photo drifts with its words on screen at load, the photo sections unmask, the rest blurs in). The
 * week's rail is the one bold moment: its heading rises word by word and its tall photo drifts.
 */
export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, media_side: "end", frame: "bleed", tone: "shelf", image_shape: "stage" }),
  section("collections", collectionGrid({ columns: 5 }), {
    link: SHOP, layout: "grid-rail", columns: 5, shape: "portrait", label: "card", align: "start", categories: { source: "all", limit: 5 },
  }),
  // Its items and link follow the journey (`primary` in index.ts): the newest four, the names on the photos.
  section("products", productsGrid(), { card_style: "overlay", photo_ratio: "square", tone: "page", align: "start", all_position: "foot" }),
  // The signature: the next six newest (the section's default list) and the store's first four categories as chips.
  section("rail", weekRail(), { link: NEW, tone: "page", motion_entrance: "words", motion_scroll: "parallax" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "split", ratio: "portrait", tone: "shelf", button_style: "link" }),
  // The store's 4th category (skirts and trousers in the demo), three across: none of them is in the grids or the rail
  // (the row rule). Never past the 4th: a store with fewer categories would get an empty row.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "overlap", tone: "page", button_style: "solid" }),
  // The four most ordered: never one of the main grid's newest four, the rail's six or the category row's three. Its
  // generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", limit: 4 }],
    text: { "وصل حديثًا": L("الأكثر طلبًا", "Most ordered"), "أحدث المنتجات في المتجر.": L("القطع التي يختارها العملاء أكثر.", "The pieces customers choose most.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "tint", frame: "band" }),
];

/** Generic shop words this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the hero takes one photo (the stage shows it square on every screen) and the content's eyebrow when it has one;
 * - the category line is optional;
 * - the week's rail is the kit's lookbook group: its heading the theme's own `custom.rail-title`, the seller's note
 *   the lookbook line, the tall photo the first lookbook photo; the signature, the photo's description and the
 *   occasion chips are the theme's own `custom` slots. All optional: a part a pack lacks hides (a chip shows its
 *   category's own name), and with no photo and no note the row starts with the pieces;
 * - the founder's story is the kit's story; the window rail is the kit's banner, its eyebrow optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "rail.eyebrow": optional("custom.rail-eyebrow"),
  "rail.heading": optional("custom.rail-title"),
  "rail.note": optional("lookbook.line"),
  "rail.sign": optional("custom.rail-sign"),
  "rail.image": optional("photos.lookbook.0"),
  "rail.image_alt": optional("custom.rail-alt"),
  ...Object.fromEntries(range(RAIL_CHIPS).map((n) => [`rail.chip_${n}`, optional(`custom.occasion-${n}`)])),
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
