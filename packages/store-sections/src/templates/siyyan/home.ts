/**
 * Siyyan's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, lists, colours, the form kind): the
 * copy lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a co-ords shopper's walk from a phone (what is here,
 * which kind of piece, what is new, one set and its two pieces, one kind of
 * piece, the shirts up close, what people choose, keep in touch):
 *   1. hero          split on the brand colour, edge to edge: the words on the saffron half, the rail of sets filling
 *                    the photo half (on a phone the photo first); the photo drifts on scroll
 *   2. collections   four tall tiles, the names on a soft dark fade; a swipe row on a phone
 *   3. products      the newest four, kit grid, shelf cards with square frames on the soft band
 *   4. set           THE SET (bespoke `sections/the-set.ts`, the signature): the whole set laid flat, then its top and
 *                    its bottom joined by a "+", then the set's own name, price and button (photo-led break)
 *   5. products-category-carousel   the store's 4th category, three products (library; every home has a
 *                    products-by-category carousel, home-essentials.test.ts)
 *   6. banner        the wide table of shirts and blouses laid flat, a card of words over it (photo-led break)
 *   7. products-grid the library grid: the four most ordered, none of the main grid's or the set's
 *   8. newsletter    the words beside the form on a soft rounded panel, last; the two-halves footer closes the page
 * The demo's twelve products all show in the main grid, the set and the library grid, so the category row repeats
 * two of them in the demo; a real store has more. No promises section: the FAQ answers the practical questions,
 * and the page stays short on a phone.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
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
import { pairFooter } from "./sections/footer";
import { theSet } from "./sections/the-set";
import { RADIUS, SIYYAN_KEY } from "./theme";

const section = kitSections(SIYYAN_KEY);
const lib = themeLib(SIYYAN_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
/** The theme's own footer: the brand half with the name, the ink half with the pages (`sections/footer.ts`). */
export const FOOTER = pairFooter();

/**
 * The set and its pieces, for any store: the dearest product of the 1st category (the sets), of the 2nd (the tops)
 * and of the 3rd (the bottoms). The dearest, not the newest, so a fresh store's set never repeats the main grid's
 * newest four; the seller picks the exact three in the editor.
 */
const piece = (categoryIndex: number) => ({ source: "category", category_index: categoryIndex, limit: 1, sort: "price-desc" });

/**
 * Motion: the theme's level is `refined` (index.ts; `MOTION_LEVEL_RULES` sets every kit body section this file leaves
 * alone: the hero's photo drifts with its words on screen at load, the photo sections unmask and drift, the rest
 * blurs in). Nothing sets its own: one calm level for the whole page.
 */
export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, media_side: "end", frame: "bleed", tone: "brand", image_shape: "fill" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "grid-rail", shape: "tall", label: "fade", align: "start", categories: { source: "all", limit: 4 } }),
  // Its items and link follow the journey (`primary` in index.ts): the newest four, shelf cards with square frames.
  section("products", productsGrid(), { card_style: "shelf", photo_ratio: "square", tone: "shelf", align: "start", all_position: "head" }),
  section("set", theSet(), { link: SHOP, tone: "page", media_side: "start", set: piece(1), top: piece(2), bottom: piece(3) }),
  // The store's 4th category, three across (the row rule: every demo category holds three products).
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "start" }), { link: SHOP, layout: "overlap", tone: "page", button_style: "solid" }),
  // The four most ordered: never one of the main grid's newest four or the set's three in the demo. Its generic labels
  // say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", limit: 4 }],
    text: { "وصل حديثًا": L("الأكثر طلبًا", "Most ordered"), "أحدث المنتجات في المتجر.": L("القطع التي يختارها العملاء أكثر.", "The pieces customers choose most.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "shelf", frame: "card" }),
];

/** Words this theme writes itself that name no trade, so they stay with every pack: shop labels. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero takes the content's eyebrow when it has one, and the tall phone crop;
 * - the category line is optional;
 * - the set takes the kit's story slots and photo (a set laid flat suits a pack's 4:5 story photo), its eyebrow
 *   optional; the About page falls back to the same photo;
 * - the wide table photo is the kit's banner (a `story`), its eyebrow optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "set.eyebrow": optional("story.eyebrow"),
  "set.heading": "story.title",
  "set.line": "story.text",
  "set.button": "story.cta",
  "set.image": "photos.story",
  "set.image_alt": "story.alt",
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
