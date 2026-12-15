/**
 * Kabl's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, a charging buyer's journey (search for it, which
 * kind, what fits, what people order):
 *   1. hero          full banner: one question over the store's search box, on a wide photo
 *   2. collections   the kinds as photo tiles, the name on a paper tag (2 across on a phone, 4 on a computer)
 *   3. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   4. specs         what every product page lists (watts, port, length), numbered ruled lines
 *   5. products      the four most ordered (journey: best sellers), kit grid, shelf cards
 *   6. banner        the banner photo inset with its words (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. newsletter    one ruled sign-up row, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroFull } from "../kit/sections/hero-full";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { KABL_KEY, RADIUS } from "./theme";

const section = kitSections(KABL_KEY);
const lib = themeLib(KABL_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"));
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, height: "banner", align: "center", search: true }),
  section("collections", collectionGrid({ columns: 4, label: "on" }), { link: SHOP, shape: "portrait" }),
  // The store's 1st category, right under the kinds, as the tree look had it.
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("specs", features(), { layout: "ruled", marker: "number", columns: 2 }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "shelf" }),
  section("banner", story({ mediaSide: "start" }), { link: SHOP, layout: "inset", tone: "shelf" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "page", frame: "ruled" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the hero's question is the hero title, its line the hero line, and the
 *   search box shows the store's search hint (`labels.search`); the eyebrow
 *   and the photo are optional;
 * - the category line and the main grid's line are optional;
 * - the specs are the kit's `features` (a title, then four items of a title
 *   and a line); everything but the title optional;
 * - the banner's eyebrow and button are optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.search_placeholder": "labels.search",
  "hero.image": optional("photos.hero.wide"),
  "hero.image_tall": optional("photos.hero.tall"),
  "hero.image_alt": optional("hero.alt"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  "specs.eyebrow": optional("features.eyebrow"),
  "specs.heading": "features.title",
  "specs.line": optional("features.line"),
  ...Object.fromEntries(
    range(KIT_COUNTS.features).flatMap((i) => [
      [`specs.feature.${i}.title`, optional(`features.items.${i}.title`)],
      [`specs.feature.${i}.line`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.button": optional("banner.cta"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
