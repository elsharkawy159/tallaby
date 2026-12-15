/**
 * Tasfya's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a summer shopper's journey (which kind, what is new,
 * where will I wear them, what comes with my order):
 *   1. hero          editorial `poster`: a top line, the pool-deck photo with the round size sticker, the giant headline
 *   2. collections   the types as a bento of rounded photos
 *   3. products      the four newest (journey: newest), kit grid, shelf cards on aqua trays
 *   4. finder        where will you wear them: big sentence links to each place's pairs (the trade's own section; only with the pack's places)
 *   5. banner        the beach-towel photo on a two-tone band (photo-led break)
 *   6. products-category-carousel   the store's 1st category, priciest first (library)
 *   7. promises      four promises around one round photo (photo-led break)
 *   8. products-grid the library grid: the next four newest, none of the main grid's
 *   9. newsletter    one ruled row, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, type Bind } from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { finder } from "../kit/sections/finder";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroEditorial } from "../kit/sections/hero-editorial";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, TASFYA_KEY } from "./theme";

const section = kitSections(TASFYA_KEY);
const lib = themeLib(TASFYA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, link2: "/faq", layout: "poster", tone: "page" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "bento", label: "card" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "shelf" }),
  section("finder", finder(), { layout: "sentences", tone: "shelf", align: "center" }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "two-tone", tone: "brand" }),
  // The store's 1st category, priciest first: in the slippers-clogs pack (clogs) it opens with a pair neither grid shows first.
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4, sort: "price-desc" }] }),
  section("promises", features(), { layout: "orbit", marker: "icon", align: "center" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى من المتجر.", "More products from the shop.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", frame: "ruled", tone: "page" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the poster's top line is the hero's eyebrow and note, its sticker the
 *   three `hero.badges` (hidden without the middle one), its second button
 *   (to the FAQ) `hero.cta2`; the photo is the wide one only;
 * - the category line is optional;
 * - the finder reads the pack's own places (`finder`, each a label and a
 *   link); without them it has no answer and draws nothing;
 * - the promises sit around the story photo.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.meta": optional("hero.note"),
  "hero.button2": optional("hero.cta2"),
  "hero.sticker_top": optional("hero.badges.0"),
  "hero.sticker_big": optional("hero.badges.1"),
  "hero.sticker_bottom": optional("hero.badges.2"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "finder.heading": optional("finder.title"),
  "finder.line": optional("finder.line"),
  ...Object.fromEntries([0, 1, 2, 3].flatMap((i) => [[`finder.answer.${i}.title`, optional(`finder.options.${i}.label`)], [`finder.answer.${i}.link`, optional(`finder.options.${i}.href`)]])),
  ...bannerBinds(),
  "promises.heading": "promises.title",
  "promises.line": optional("promises.line"),
  "promises.image": "photos.story",
  "promises.image_alt": "story.alt",
  ...Object.fromEntries([0, 1, 2, 3].flatMap((i) => [[`promises.feature.${i}.title`, `trust.${i}.title`], [`promises.feature.${i}.line`, `trust.${i}.line`]])),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
