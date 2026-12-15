/**
 * Doodle's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a toy shopper's journey (what is in the box, which
 * kind, what others pick, why wood, one kind in depth, what to check, more of
 * the shop):
 *   1. hero          mosaic `bento`: the words, the wooden dinosaurs tall, the first featured toy, a cherry note
 *   2. collections   every category as a round photo, one centred row (a swipe row on a phone)
 *   3. products      the four most ordered (journey: best sellers), overlay cards
 *   4. story         "why wood?": a round photo in a coloured ring beside the words (photo-led break)
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. kinds         what to check before choosing, cards with round icons on the mint shelf
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    a sign-up beside its words on the mint shelf, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionRail } from "../kit/sections/collection-rail";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { DOODLE_KEY, RADIUS } from "./theme";

const section = kitSections(DOODLE_KEY);
const lib = themeLib(DOODLE_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  // The words, a tall photo, the store's first featured toy (a link, no cart button) and a note, as tiles.
  section("hero", heroMosaic(), { layout: "bento", link: SHOP }),
  // Every category of the shop (Doodle has eight), round photos in one centred row.
  section("collections", collectionRail(), { link: SHOP, shape: "circle", align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "overlay", photo_ratio: "square", align: "center" }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "circle", tone: "page", media_side: "end" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("kinds", features(), { layout: "cards", marker: "icon", icon_style: "circle", tone: "shelf" }),
  // The next four best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "shelf" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the bento's photo is the hero's wide photo, its eyebrow optional; its
 *   note is the first promise, optional;
 * - the category line and the main grid's line are optional;
 * - the story's eyebrow and button are optional;
 * - the kinds are the kit's `features` (a title, then four items of a title
 *   and a line); everything but the title optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  "hero.note_value": optional("trust.0.title"),
  "hero.note_line": optional("trust.0.line"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  "story.button": optional("story.cta"),
  "kinds.eyebrow": optional("features.eyebrow"),
  "kinds.heading": "features.title",
  "kinds.line": optional("features.line"),
  ...Object.fromEntries(
    range(4).flatMap((i) => [
      [`kinds.feature.${i}.title`, optional(`features.items.${i}.title`)],
      [`kinds.feature.${i}.line`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
