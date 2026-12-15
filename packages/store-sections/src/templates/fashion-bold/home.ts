/**
 * Alwan's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a jeans shopper's journey (which cut, what sells,
 * what is the fabric, how do I get my fit):
 *   1. hero          mosaic ticket: the big photo with the words on a card, two numbered photos beside it
 *   2. collections   four tall cards, one per cut, the name on a card under the photo
 *   3. products      the four best sellers (journey), kit grid, white shelf cards
 *   4. story         the fabric story on an indigo panel (photo-led break)
 *   5. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   6. fit           your fit in three numbered steps, a square photo each (photo-led break)
 *   7. products-grid the library grid: the next eight best sellers, so none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    one row on indigo; the columns footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, promisesBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroMosaic } from "../kit/sections/hero-mosaic";
import { imageRows } from "../kit/sections/image-rows";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { FASHION_BOLD_KEY, RADIUS } from "./theme";

const section = kitSections(FASHION_BOLD_KEY);
const lib = themeLib(FASHION_BOLD_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroMosaic(), { layout: "ticket", link: SHOP, numbered: true }),
  section("collections", collectionGrid({ columns: 4, label: "card", shape: "portrait" }), { link: SHOP }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "shelf" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "inset", tone: "brand" }),
  lib("products-category-carousel", { lists: [undefined, { categoryIndex: 1, limit: 4 }] }),
  section("fit", imageRows(), { layout: "steps", marker: "step", ratio: "square" }),
  // The next eight best sellers: never one of the main grid's four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 8 }],
    text: { "وصل حديثًا": L("منتجات مطلوبة أخرى", "More best sellers"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  // Product promises, so no truck: nothing here speaks of delivery.
  section("promises", promises(), { icon_1: "box", icon_2: "heart", icon_3: "shield", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "brand" }),
];

/** Generic shop words this theme writes itself: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const STEPS = [0, 1, 2];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the ticket's two side photos are the first slide's photo and the banner
 *   photo, captioned by their titles, all optional;
 * - the category line, the main grid's line and the promises title are optional;
 * - the fit steps are the kit's `features` (a title, then three items with a
 *   photo each from `photos.features`); everything but the title optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.wide",
  "hero.image_alt": "hero.alt",
  "hero.tile.0.image": optional("photos.slides.0"),
  "hero.tile.0.image_alt": optional("slides.0.alt"),
  "hero.tile.0.caption": optional("slides.0.title"),
  "hero.tile.1.image": optional("photos.banner"),
  "hero.tile.1.image_alt": optional("banner.alt"),
  "hero.tile.1.caption": optional("banner.title"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...storyBinds(),
  "fit.eyebrow": optional("features.eyebrow"),
  "fit.heading": "features.title",
  "fit.line": optional("features.line"),
  ...Object.fromEntries(
    STEPS.flatMap((i) => [
      [`fit.item.${i}.image`, optional(`photos.features.${i}`)],
      [`fit.item.${i}.image_alt`, optional(`features.items.${i}.alt`)],
      [`fit.item.${i}.title`, optional(`features.items.${i}.title`)],
      [`fit.item.${i}.text`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
