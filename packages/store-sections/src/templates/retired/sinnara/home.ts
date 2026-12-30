/**
 * Sinnara's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind, the
 * yarn colours): the copy lives in `CONTENT` (demo.ts) and reaches a section
 * through `BIND`.
 *
 * Home, eight sections, a crochet shopper's walk (what kind of piece, what
 * just arrived, which yarn colour and how to ask for it, one kind in full,
 * the shop in words, more new pieces, news by letter):
 *   1. hero          THE HOOP HERO (sections/hoop-hero.ts): the words, and a round photo in a wooden hoop with a clasp
 *                    and a running stitch (the hoop first on a phone)
 *   2. collections   the eight kinds in rings like small hoops, four across, centred names (a rail on a phone)
 *   3. products      the four newest (journey), kit grid, paper cards with a hairline on the 3:4 white stage, category chips
 *   4. board         THE STITCH BOARD, the signature (sections/stitch-board.ts): the basket photo beside a yarn shade
 *                    card, the seller's note, links to the store's first three categories (photo-led break)
 *   5. products-category-carousel   the store's 4th category (embroidered hoops), three across (library)
 *   6. story         two-tone: the words on the olive half, the bag on a chair on the other (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   8. newsletter    a photo of folded blankets beside the sign-up, on a rose card; the columns footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts); the stitch board's heading rises word by
 * word and its basket photo drifts. No React here.
 */
import { L } from "../../../designs/_kit";
import type { LiquidPage } from "../../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds,
  type Bind,
} from "../../kit/bind";
import { kitSections } from "../../kit/compose";
import { aboutPage } from "../../kit/sections/about-page";
import { collectionGrid } from "../../kit/sections/collection-grid";
import { contactPage } from "../../kit/sections/contact-page";
import { faqPage } from "../../kit/sections/faq-page";
import { footerSection } from "../../kit/sections/footer";
import { headerSection } from "../../kit/sections/header";
import { newsletter } from "../../kit/sections/newsletter";
import { productsGrid } from "../../kit/sections/products-grid";
import { story } from "../../kit/sections/story";
import { themeLib, type ThemeSection } from "../../kit/theme";
import { hoopHero } from "./sections/hoop-hero";
import { stitchBoard, YARN_COLOURS, YARNS } from "./sections/stitch-board";
import { RADIUS, SINNARA_KEY } from "./theme";

const section = kitSections(SINNARA_KEY);
const lib = themeLib(SINNARA_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("minimal"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  // The words on the cotton page; the photo in a wooden hoop with its clasp and a running stitch in the brand colour.
  section("hero", hoopHero(), { link: NEW, media_side: "end", tone: "page", stitch: true }),
  // Eight kinds in rings, four across on a computer, swiped on a phone; the names centred under them.
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "grid-rail", columns: 4, shape: "ring", label: "below", align: "center", categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts). Paper cards with a hairline: each packshot whole on the white 3:4 stage.
  section("products", productsGrid(), { card_style: "framed", photo_ratio: "stage", links: "categories", links_style: "chips", all_position: "head" }),
  // The signature on the soft band: its links are the store's first three categories (the section's default list).
  // The yarn colours are layout (a seller types their own); their names are copy, bound from the content.
  section("board", stitchBoard(), { ...YARN_COLOURS, link: "/contact", media_side: "start", section_tone: "alt", motion_entrance: "words", motion_scroll: "parallax" }),
  // The store's 4th category (embroidered hoops in the demo), three across: none of them is in either grid (the row rule).
  // The 4th at most, so a store with only four categories still fills the row.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  // The shop in words on the olive half, the bag on a chair on the other.
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "two-tone", media_side: "end", ratio: "square", tone: "brand", button_style: "outline" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("منتجات أخرى وصلت حديثًا", "More new arrivals"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "photo", tone: "shelf", frame: "card", media_side: "start" }),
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
 * - the hoop hero shows one photo, no phone crop (the circle suits any screen);
 * - the category line is optional;
 * - every word of the stitch board (heading, note, link label, button, photo
 *   description, each yarn's name) and its photo are the theme's own `custom`
 *   slots, all optional: a pack without them shows the colours and the
 *   store's categories with no words; the colours are the section's own
 *   `color` settings, never copy;
 * - the story's eyebrow is optional;
 * - the newsletter's photo and its description are the theme's own, optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "board.heading": optional("custom.board-title"),
  "board.note": optional("custom.board-note"),
  "board.pieces_label": optional("custom.board-pieces"),
  "board.button": optional("custom.board-cta"),
  "board.image": optional("photos.custom.board"),
  "board.image_alt": optional("custom.board-alt"),
  ...Object.fromEntries(range(YARNS).map((n) => [`board.yarn_${n}_name`, optional(`custom.yarn-${n}`)])),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  ...newsletterBinds(),
  "newsletter.image": optional("photos.custom.newsletter"),
  "newsletter.image_alt": optional("custom.newsletter-alt"),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
