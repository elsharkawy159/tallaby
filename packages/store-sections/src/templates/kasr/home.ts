/**
 * Kasr's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a women's shoe shopper's journey (which kind, what do
 * people order, which size am I, how does it fit):
 *   1. hero          mosaic `ticket`: the big photo with a numbered paper label on its corner, two side campaigns
 *   2. collections   the categories as a ruled list, the first one's photo large beside it
 *   3. products      the four most ordered (journey: best sellers), kit grid, plain cards on the porcelain band
 *   4. sizes         the size chart: each size and its foot length in centimetres (the trade's own section; only with the pack's chart)
 *   5. story         the fit story on one wide photo (photo-led break)
 *   6. products-category-carousel   the store's 1st category, priciest first (library)
 *   7. banner        the pack's banner photo with its line (photo-led break)
 *   8. products-grid the library grid: the next four best sellers, none of the main grid's
 *   9. newsletter    a big sign-up band, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, storyBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionList } from "../kit/sections/collection-list";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { services } from "../kit/sections/services";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { KASR_KEY, RADIUS } from "./theme";

const section = kitSections(KASR_KEY);
const lib = themeLib(KASR_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "ticket", link: SHOP }),
  section("collections", collectionList(), { link: SHOP, style: "rows", lead: "photo" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", tone: "shelf", align: "center" }),
  section("sizes", services(), { layout: "menu", columns: 2, align: "center" }),
  section("story", story({ mediaSide: "start" }), { link: "/products?sort=newest", layout: "wide" }),
  // The store's 1st category, priciest first: in the womens-shoes pack (heels) it opens with a pair the main grid does not show.
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4, sort: "price-desc" }] }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "overlap" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "tint" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/** The size chart's rows in the womens-shoes pack (`custom.size-row-N-*`). */
const SIZE_ROWS = 7;

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the ticket's label is the pack's size range (`custom.hero-label`), else
 *   the hero's eyebrow; its two side campaigns are the kit's slides (photo,
 *   title as the caption, alt);
 * - the category line is optional;
 * - the size chart reads the pack's own rows (`custom.size-*`); without them
 *   it has no row and draws nothing.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": firstOf("custom.hero-label", "hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  ...Object.fromEntries([0, 1].flatMap((i) => [[`hero.tile.${i}.image`, `photos.slides.${i}`], [`hero.tile.${i}.image_alt`, `slides.${i}.alt`], [`hero.tile.${i}.caption`, `slides.${i}.title`]])),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "sizes.heading": optional("custom.size-title"),
  "sizes.line": optional("custom.size-line"),
  ...Object.fromEntries(Array.from({ length: SIZE_ROWS }, (_, i) => [[`sizes.item.${i}.title`, optional(`custom.size-row-${i + 1}-name`)], [`sizes.item.${i}.value`, optional(`custom.size-row-${i + 1}-value`)]]).flat()),
  ...storyBinds(),
  ...bannerBinds(),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
