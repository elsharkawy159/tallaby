/**
 * Saat's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a watch buyer's journey (which kind, what sells,
 * analogue or smart, what to check):
 *   1. hero          split: the midnight half with the words beside one watch on its white stage
 *   2. collections   the kinds of watches in round bezel rings, centred, with their counts (4 across, 2 on a phone)
 *   3. products      the four best sellers (journey: best sellers), kit grid, centred cards on the steel band
 *   4. campaign      the trade's own moment, "hands or smart?": the heading, a wide photo of a smartwatch beside a
 *                    classic one, then the words and a button to the smartwatches (a story used as a banner; photo-led break)
 *   5. products-category-carousel   the store's 3rd category, the row the campaign opens (watches: smart and sport) (library)
 *   6. specs         what every watch's page states (case, movement, glass, strap), numbered beside the story photo (the open movement)
 *   7. products-grid the library grid: the next four best sellers, none of the main grid's
 *   8. promises      four promises
 *   9. newsletter    one row between two hairlines, last
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, promisesBinds,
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
import { heroSplit } from "../kit/sections/hero-split";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { promises } from "../kit/sections/promises";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, SAAT_KEY } from "./theme";

const section = kitSections(SAAT_KEY);
const lib = themeLib(SAAT_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("minimal"));
export const FOOTER = footerSection("columns");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroSplit({ mediaSide: "end" }), { link: SHOP, media_side: "end", frame: "bleed", tone: "brand", image_shape: "stage" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, shape: "ring", align: "center", show_count: true }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "centered", tone: "shelf", align: "center" }),
  section("campaign", story({ mediaSide: "start" }), { layout: "wide", button_style: "outline" }),
  // The store's 3rd category, right under the campaign that opens it (watches: smart and sport).
  lib("products-category-carousel", { lists: [{ offset: 2 }, { categoryIndex: 3, limit: 4 }] }),
  section("specs", features(), { layout: "photo", marker: "number", align: "start" }),
  // The next four best sellers: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", offset: 4, limit: 4 }],
    text: { "وصل حديثًا": L("المزيد من المتجر", "More from the shop"), "أحدث المنتجات في المتجر.": L("منتجات أخرى يختارها العملاء.", "More products customers choose.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("promises", promises(), { icon_1: "shield", icon_2: "box", icon_3: "chat", icon_4: "refresh" }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "page", frame: "ruled" }),
];

/** Generic shop labels this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const POINTS = [0, 1, 2, 3];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero shows the content's eyebrow;
 * - the category line is optional;
 * - the campaign is the kit's banner (its photo, heading and words; its
 *   eyebrow and button optional), its button to the pack's 2nd header link
 *   (the watches pack: the smartwatches), hidden without one; the story's
 *   own words stay on the About page;
 * - the specs are the kit's four features beside the story photo, their eyebrow and line optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds(),
  "hero.eyebrow": "hero.eyebrow",
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "campaign.eyebrow": optional("banner.eyebrow"),
  "campaign.heading": "banner.title",
  "campaign.text": "banner.line",
  "campaign.button": optional("banner.cta"),
  "campaign.link": optional("nav.1.href"),
  "campaign.image": "photos.banner",
  "campaign.image_alt": "banner.alt",
  "specs.eyebrow": optional("features.eyebrow"),
  "specs.heading": "features.title",
  "specs.line": optional("features.line"),
  "specs.image": "photos.story",
  "specs.image_alt": "story.alt",
  ...Object.fromEntries(POINTS.flatMap((i) => [[`specs.feature.${i}.title`, `features.items.${i}.title`], [`specs.feature.${i}.line`, `features.items.${i}.line`]])),
  ...promisesBinds(),
  "promises.heading": optional("promises.title"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
