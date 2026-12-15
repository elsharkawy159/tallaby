/**
 * Kholkhal's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a hair accessories buyer's journey (which kind, what
 * sells, which suits my hair):
 *   1. hero          split on a lilac panel: a cherry badge and the words beside the clips in an arched window
 *   2. collections   square category cards, the name on the photo (a swipe row on a phone, 4 across on a computer)
 *   3. products      the four best sellers (journey: best sellers), kit grid, soft lilac trays
 *   4. story         a round photo in a coloured ring beside the words (photo-led break)
 *   5. finder        shop by hair type: three big sentences, each a ready search (the trade's own section)
 *   6. products-category-carousel   the store's 1st category (library)
 *   7. banner        the scrunchie campaign: a wide photo with the words on a card over its corner (photo-led break)
 *   8. products-grid the library grid: the next four best sellers, none of the main grid's
 *   9. newsletter    split on the lilac shelf, last
 * The finder reads the pack's own finder (`finder`, `custom.finder-N-for`); a pack without one leaves it out.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { finder } from "../kit/sections/finder";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { KHOLKHAL_KEY, RADIUS } from "./theme";

const section = kitSections(KHOLKHAL_KEY);
const lib = themeLib(KHOLKHAL_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, media_side: "end", frame: "panel", tone: "shelf", image_shape: "arch", accent_shape: true, eyebrow_style: "badge" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "grid-rail", shape: "square", label: "on" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "shelf", align: "center" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "circle", tone: "page" }),
  section("finder", finder(), { layout: "sentences", align: "start" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("banner", story({ mediaSide: "end" }), { layout: "overlap", button_style: "solid" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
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

const OPTIONS = [0, 1, 2];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero's badge is the content's eyebrow;
 * - the category eyebrow and line are optional;
 * - the story's second paragraph is the pack's own (`custom.story-more`), optional;
 * - the finder is the pack's finder: its question and line, and three answers
 *   (each option's item, link and who it is for), all optional;
 * - the banner is the kit's banner, its eyebrow and button optional, the
 *   button to the pack's 2nd header link (hair accessories: the scrunchies),
 *   hidden without one.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": "hero.eyebrow",
  ...collectionBinds(),
  "collections.eyebrow": optional("categories.eyebrow"),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  "story.text_2": optional("custom.story-more"),
  "finder.heading": optional("finder.title"),
  "finder.line": optional("finder.line"),
  ...Object.fromEntries(
    OPTIONS.flatMap((i) => [
      [`finder.answer.${i}.title`, optional(`finder.options.${i}.label`)],
      [`finder.answer.${i}.line`, optional(`custom.finder-${i + 1}-for`)],
      [`finder.answer.${i}.link`, optional(`finder.options.${i}.href`)],
    ]),
  ),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.heading": "banner.title",
  "banner.text": "banner.line",
  "banner.button": optional("banner.cta"),
  "banner.link": optional("nav.1.href"),
  "banner.image": "photos.banner",
  "banner.image_alt": "banner.alt",
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
