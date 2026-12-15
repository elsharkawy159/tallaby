/**
 * TechHub's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a device buyer's journey (search for it, which
 * department, what people order, which brand, what to check):
 *   1. hero          full, on a grey panel: one question over the store's search box, no photo
 *   2. collections   the departments as an index of ruled rows
 *   3. products      the four most ordered (journey: best sellers), kit grid, centred cards, the categories as underlined links
 *   4. brands        the brands the shop carries, as wordmark tiles (only with the content's brands)
 *   5. products-category-carousel   the store's 2nd category, three across (library)
 *   6. story         the showroom photo with its words, wide (photo-led break)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. specs         what every product page lists, ruled lines with checks
 *   9. newsletter    a split sign-up band, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, storyBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { brands } from "../kit/sections/brands";
import { collectionList } from "../kit/sections/collection-list";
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
import { RADIUS, TECHHUB_KEY } from "./theme";

const section = kitSections(TECHHUB_KEY);
const lib = themeLib(TECHHUB_KEY, RADIUS);
const SHOP = "/products";

/** Brand tiles the content may fill (`custom.brand-N`). */
const BRANDS = 6;

export const HEADER = section("header", headerSection("bar"), { show_categories: true });
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { link: SHOP, search: true, frame: "panel", tone: "shelf", height: "auto", align: "center" }),
  section("collections", collectionList(), { link: SHOP, style: "index", columns: 2, categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "centered", links: "categories", links_style: "underline" }),
  section("brands", brands(), { layout: "tiles", columns: BRANDS, tone: "shelf", align: "center" }),
  // The store's 2nd category (phones in the demo), three across: a pack category holds at least three.
  lib("products-category-carousel", { lists: [{ offset: 1 }, { categoryIndex: 2, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("story", story({ mediaSide: "end" }), { link: "/about", layout: "wide" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
  }),
  section("specs", features(), { layout: "ruled", marker: "check", columns: 2, rules: true }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "shelf" }),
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
 * - the hero is the question (hero title and line) over the search box with
 *   the store's search hint (`labels.search`); its eyebrow and photo are
 *   optional (the demo has none: the search is the hero);
 * - the category line and the main grid's line are optional;
 * - the brands are not in the kit: their heading and names
 *   (`custom.brands-title`, `custom.brand-N`) are optional, and without them
 *   the section draws nothing;
 * - the specs are the kit's `features` (a title, then four items).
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
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "brands.heading": optional("custom.brands-title"),
  ...Object.fromEntries(range(BRANDS).map((i) => [`brands.brand.${i}.name`, optional(`custom.brand-${i + 1}`)])),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  "specs.eyebrow": optional("features.eyebrow"),
  "specs.heading": "features.title",
  "specs.line": optional("features.line"),
  ...Object.fromEntries(
    range(KIT_COUNTS.features).flatMap((i) => [
      [`specs.feature.${i}.title`, optional(`features.items.${i}.title`)],
      [`specs.feature.${i}.line`, optional(`features.items.${i}.line`)],
    ]),
  ),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
