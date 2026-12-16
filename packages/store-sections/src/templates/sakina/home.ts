/**
 * Sakina's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a calm walk for a shopper choosing something for
 * prayer or a gift (what is here, which kind, what do people choose, the gift
 * sets, more to choose from, who we are, what to expect):
 *   1. hero          split, the photo in a tall arch at the start, the words beside it (the signature)
 *   2. collections   the categories as a calm row of round tiles, generous space
 *   3. products      the four most chosen (journey: best sellers), kit grid, framed cards on the sand shelf
 *   4. banner        the gift sets: a story on the one dark emerald band, the heading over a wide photo (photo-led break)
 *   5. products-grid the library grid: the next four best sellers, so none of the main grid's
 *   6. story         the shop, photo at the start in a tall frame, generous space
 *   7. promises      four promises about the products and the catalogue only
 *   8. newsletter    light, last; the columns footer closes the page
 * No `products-category-carousel`: eight sections at most (spec), and a photo-led break between the two product
 * sections leaves no room for a third. Motion: the theme's `refined` level (index.ts), except the two text-only
 * sections, whose headings appear word by word.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  promisesBinds, storyBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionRail } from "../kit/sections/collection-rail";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, SAKINA_KEY } from "./theme";

const section = kitSections(SAKINA_KEY);
const lib = themeLib(SAKINA_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  // The arch: a tall rounded photo with a white border, at the start; on a phone the words come first.
  section("hero", heroSplit({ mediaSide: "start" }), { link: SHOP, media_side: "start", frame: "bleed", tone: "page", image_shape: "arch" }),
  section("collections", collectionRail(), { link: SHOP, align: "center", section_space: "large" }),
  // Its items and link follow the journey (`primary` in index.ts). Framed cards on the product stage, on the sand shelf.
  section("products", productsGrid(), { card_style: "framed", tone: "shelf", align: "center" }),
  // The one dark band: the gift sets, the heading over a wide photo that drifts a little (the level's parallax).
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "wide", section_tone: "dark" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  // 2 across on a tablet (two rows of 2, never 3 + 1).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("story", story({ mediaSide: "start" }), { link: "/about", media_side: "start", layout: "split", ratio: "portrait", button_style: "link", section_space: "large" }),
  // Product promises: nothing here speaks of delivery, so no truck.
  // The store's 2nd category, priciest first, three across (every category holds three products; the row rule).
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 3, sort: "price-desc" }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("promises", promises(), { icon_1: "box", icon_2: "heart", icon_3: "shield", icon_4: "chat", motion_entrance: "words" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", tone: "page", frame: "card", motion_entrance: "words" }),
];

/** Generic shop words this theme writes itself: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the arch is a tall frame, so the hero takes the content's tall photo on every screen (no phone crop), and shows
 *   the content's eyebrow over the heading when it has one;
 * - the category line is optional (the part hides);
 * - the dark band is the kit's banner (a `story`), its eyebrow optional;
 * - the promises heading is optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.image": "photos.hero.tall",
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...storyBinds(),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
