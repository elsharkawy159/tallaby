/**
 * Hareer's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, the trade's journey for a dress or clothing boutique:
 *   1. hero          editorial: the headline set huge, one framed portrait beside the words (from 768px)
 *   2. collections   four tall category tiles (4 across on a computer, 2 on a tablet and phone)
 *   3. products      the four most-loved pieces (journey: best sellers), kit grid
 *   4. story         fabric and finish, photo first (photo-led break)
 *   5. products-category-carousel   the store's 3rd category (dresses: summer, after the summer story photo), a row of 4 (library)
 *   6. banner        a story used as a banner, photo on the other side (photo-led break)
 *   7. products-grid the library grid: the whole range, priciest first, eight pieces, 4 across (2 on a phone)
 *   8. promises      four product promises
 *   9. newsletter    light, last; the plum brand footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  promisesBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroEditorial } from "../kit/sections/hero-editorial";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { FASHION_LUXE_KEY, RADIUS } from "./theme";

const section = kitSections(FASHION_LUXE_KEY);
const lib = themeLib(FASHION_LUXE_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "beside" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain" }),
  section("story", story({ mediaSide: "start" }), { link: "/about" }),
  // The store's 3rd category, not the 2nd: a pack's banner (next) often names its 2nd (dresses: evening), and the library
  // grid below leads with the priciest pieces, which the 4th (dresses: modest maxi) would repeat. The design's own
  // columns (4, 3 on a tablet): a pack's catalogue fits the limit to full rows of 4 (`fitCategoryLists`); every fashion pack
  // has four products a category. (A columns override sized the rail's cards for 4 and showed 3, leaving a hole.)
  lib("products-category-carousel", { lists: [{ offset: 2 }, { categoryIndex: 3, limit: 4 }] }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP }),
  // The whole range, priciest first: its first row repeats none of the main grid's best sellers (dresses, Hareer), and it
  // never skips products, so a store with a few products still sees them all. Its generic labels say so (`NEUTRAL`).
  // 4 across on a tablet too, so its eight fill two rows (never 3 + 3 + 2).
  lib("products-grid", {
    lists: [{ source: "all", sort: "price-desc" }],
    text: { "وصل حديثًا": L("كل المنتجات", "All products"), "أحدث المنتجات في المتجر.": L("تصفّح تشكيلة المتجر كاملة.", "Browse the whole range.") },
    nodes: { "المنتجات": { tablet: { columns: 4 } } },
  }),
  // Product promises, so no truck: nothing here speaks of delivery.
  section("promises", promises(), { icon_1: "heart", icon_2: "box", icon_3: "shield", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit defaults, with four changes:
 * - the editorial hero frames ONE portrait photo, so `image` takes the tall
 *   crop (the wide one when a content has none) and there is no phone crop;
 * - the category line, the promises heading and the banner's words are
 *   optional: without them the part hides (the banner then shows its photo alone).
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.image": firstOf("photos.hero.tall", "photos.hero.wide"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...storyBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.heading": optional("banner.title"),
  "banner.text": optional("banner.line"),
  "banner.button": optional("banner.cta"),
  "banner.image": "photos.banner",
  "banner.image_alt": optional("banner.alt"),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
