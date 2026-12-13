/**
 * Hareer's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, the trade's journey for a dress or clothing boutique:
 *   1. hero          editorial: the headline set huge, one framed portrait off-axis
 *   2. collections   four tall category tiles (4 across on a computer)
 *   3. products      the four most-loved pieces (journey: best sellers), kit grid
 *   4. story         fabric and finish, photo first (photo-led break)
 *   5. products-category-carousel   one category, three across (library)
 *   6. banner        a story used as a banner, photo on the other side (photo-led break)
 *   7. products-grid the library grid: eight pieces, 4 across, 2 on a phone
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
  section("hero", heroEditorial(), { link: SHOP }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid({ cardStyle: "plain" })),
  section("story", story({ mediaSide: "start" }), { link: "/about" }),
  // The store's 2nd category (dresses: evening), three across; a pack category holds at least three products,
  // so the row is always full, and a pack's catalogue fits the limit (`fitCategoryLists`).
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 6 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP }),
  lib("products-grid"),
  // Product promises, so no truck: nothing here speaks of delivery.
  section("promises", promises(), { icon_1: "heart", icon_2: "box", icon_3: "shield", icon_4: "chat" }),
  section("newsletter", newsletter(), { form: "newsletter" }),
];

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
