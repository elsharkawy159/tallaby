/**
 * Barber's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, a grooming shopper's journey (what is new, which
 * kind, what is in the range):
 *   1. hero          split on the green: the words beside a photo that fills its half, a second button to the contact page
 *   2. collections   square category cards (a rail on a phone)
 *   3. products      the four newest (journey), plain cards, "View all" at the foot
 *   4. banner        the wide counter photo on the green band (photo-led break)
 *   5. products-category-carousel   the store's 1st category, three across (library)
 *   6. range         the four parts of grooming as cards
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. newsletter    a green strip, last; the green brand footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { BARBER_KEY, RADIUS } from "./theme";

const section = kitSections(BARBER_KEY);
const lib = themeLib(BARBER_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("bar"));
export const FOOTER = footerSection("brand");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, link2: "/contact", button2_style: "outline", media_side: "end", frame: "bleed", tone: "brand", image_shape: "fill" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "grid-rail", shape: "square", label: "card" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", all_position: "foot" }),
  section("banner", story({ mediaSide: "start" }), { link: SHOP, layout: "wide", tone: "brand" }),
  // The store's 1st category, three across: the men's grooming pack holds three products a category (the row rule).
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("range", features(), { layout: "cards", marker: "icon", icon_style: "square", tone: "shelf", columns: 4 }),
  // The next four newest: never one of the main grid's four while it shows the newest. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من الجديد", "More new in"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت حديثًا.", "More products that just arrived.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "brand" }),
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
 * - the split hero shows one photo on every screen (the tall crop); its
 *   eyebrow and second button (`hero.cta2`, to the contact page) are optional;
 * - the banner's eyebrow and button are optional;
 * - the range is the kit's features: a heading and four parts, each a title
 *   and a line (the eyebrow and line optional).
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.image": "photos.hero.tall",
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.button2": optional("hero.cta2"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.button": optional("banner.cta"),
  "range.eyebrow": optional("features.eyebrow"),
  "range.heading": "features.title",
  "range.line": optional("features.line"),
  ...Object.fromEntries([0, 1, 2, 3].flatMap((i) => [[`range.feature.${i}.title`, `features.items.${i}.title`], [`range.feature.${i}.line`, `features.items.${i}.line`]])),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
