/**
 * Shasha's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a device buyer's journey (what is on, which device,
 * what people order, which kind does what, where is my order):
 *   1. hero          mosaic `ticket`: the big campaign photo with a numbered ticket, two side campaigns beside it
 *   2. collections   all the categories as a numbered index in two columns, with their counts
 *   3. products      the four most ordered (journey: best sellers), kit grid, plain cards, the categories as pills over them
 *   4. kinds         what each kind of device is for, a photo above each, on the shelf
 *   5. products-category-carousel   the store's 1st category, a row of four (library)
 *   6. story         one wide photo with the shop's story (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. help          where is my order: the orders page and the store's WhatsApp, on the shelf
 *   9. newsletter    a sign-up card, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { imageRows } from "../kit/sections/image-rows";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { orderHelp } from "../kit/sections/order-help";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, SHASHA_KEY } from "./theme";

const section = kitSections(SHASHA_KEY);
const lib = themeLib(SHASHA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "ticket", link: SHOP, numbered: true }),
  section("collections", collectionList(), { link: SHOP, style: "index", columns: 2, show_count: true, categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts).
  section("products", productsGrid(), { card_style: "plain", links: "categories", links_style: "pills" }),
  section("kinds", imageRows(), { layout: "columns", marker: "none", ratio: "square", tone: "shelf" }),
  // The store's 1st category, a row of four.
  lib("products-category-carousel", { lists: [undefined, { limit: 4 }] }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "wide" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  // Where is my order: generic shop words, true for every store (`NEUTRAL`); the WhatsApp button shows only when the store has WhatsApp.
  section("help", orderHelp(), {
    layout: "ask",
    tone: "shelf",
    heading: L("أين طلبي؟", "Where is my order?"),
    line: L("تابع طلبك من صفحة طلباتي، أو راسلنا.", "Follow your order on My orders, or message us."),
    button: L("طلباتي", "My orders"),
    button_2: L("راسلنا على واتساب", "Message us on WhatsApp"),
  }),
  section("newsletter", newsletter(), { form: "newsletter", frame: "card" }),
];

/** Generic shop labels this theme writes itself: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = [
  "help.heading",
  "help.line",
  "help.button",
  "help.button_2",
  "products-grid.text.وصل حديثًا",
  "products-grid.text.أحدث المنتجات في المتجر.",
];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the ticket's label is the hero's eyebrow (optional); its two side
 *   campaigns are the kit's slides (photo, title as the caption, alt);
 * - the category line and the main grid's line are optional;
 * - the kinds are the kit's `features` (a title, then four items of a photo,
 *   a title and a line); everything but the title optional. (The kit's
 *   `features` section is not used: its settings name a screen, «الشاشة»,
 *   this theme's name.)
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  ...Object.fromEntries(
    [0, 1].flatMap((i) => [
      [`hero.tile.${i}.image`, optional(`photos.slides.${i}`)],
      [`hero.tile.${i}.image_alt`, optional(`slides.${i}.alt`)],
      [`hero.tile.${i}.caption`, optional(`slides.${i}.title`)],
    ]),
  ),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "kinds.eyebrow": optional("features.eyebrow"),
  "kinds.heading": "features.title",
  "kinds.line": optional("features.line"),
  ...Object.fromEntries(
    range(KIT_COUNTS.features).flatMap((i) => [
      [`kinds.item.${i}.image`, optional(`photos.features.${i}`)],
      [`kinds.item.${i}.image_alt`, optional(`features.items.${i}.alt`)],
      [`kinds.item.${i}.title`, optional(`features.items.${i}.title`)],
      [`kinds.item.${i}.text`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...storyBinds(),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
