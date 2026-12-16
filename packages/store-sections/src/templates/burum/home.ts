/**
 * Burum's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, lists, colours, the form kind): the
 * copy lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a parent's walk from a phone (what is here, which kind,
 * what is new, which age, the rail of little clothes, one kind up close, how
 * the clothes are made and sized, what other parents choose, keep in touch):
 *   1. hero          editorial `inline`: "sets, pyjamas and dresses" in big rounded type with two small photos of folded
 *                    knits in the line, the line and button beside four quick links to the kinds; its words fade as the
 *                    page scrolls on (refined)
 *   2. collections   four tall tiles, names under them, centred head (a sideways rail on phones)
 *   3. products      the newest four: tall white frames on butter shelf panels, the wishlist heart on each
 *   4. ages          THE AGE STRIP (bespoke `sections/ages.ts`): four arched tiles in nursery colours, newborn to teens,
 *                    each garment drawing taller than the last; the tiles scale in one after another
 *   5. banner        the wide rail of tiny garments on birch, the words under it; it drifts (photo-led break)
 *   6. products-category-carousel   the store's 3rd category, three products (library)
 *   7. story         the open birch wardrobe in a round frame on the butter band (photo-led break)
 *   8. products-grid the library grid: the four most ordered, none of the main grid's
 *   9. newsletter    a centred card on the light brand colour, last; the scalloped hem footer closes the page
 * No promises section: the FAQ answers the practical questions, and the page stays short on a phone.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  storyBinds, type Bind,
} from "../kit/bind";
import { kitSections, type KitBlock } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { headerSection } from "../kit/sections/header";
import { heroEditorial } from "../kit/sections/hero-editorial";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { themeLib, type ThemeSection } from "../kit/theme";
import { ageStrip } from "./sections/ages";
import { hemFooter } from "./sections/footer";
import { BURUM_KEY, RADIUS } from "./theme";

const section = kitSections(BURUM_KEY);
const lib = themeLib(BURUM_KEY, RADIUS);
const SHOP = "/products";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
/** The theme's own footer: everything centred on the brand colour under a scalloped hem (`sections/footer.ts`). */
export const FOOTER = hemFooter();

/**
 * The age strip's groups, smallest first, each with its tile colour and drawing. The labels name ages only (no range,
 * no size: the seller adds those in each tile's small line), and every tile opens the shop until the seller points it
 * at a category. Ages name no trade, so they stay with every pack (`NEUTRAL`).
 */
export const AGES: readonly { label: { ar: string; en: string }; color: string; figure: string }[] = [
  { label: L("المواليد", "Newborn"), color: "#f4d6cd", figure: "bodysuit" },
  { label: L("الصغار", "Toddlers"), color: "#f3e2a6", figure: "tee" },
  { label: L("الأطفال", "Kids"), color: "#d5e4d3", figure: "dress" },
  { label: L("الكبار", "Older kids"), color: "#d4e3ec", figure: "hoodie" },
];

const ageBlocks: readonly KitBlock[] = AGES.map(({ label, color, figure }) => ({ type: "age", settings: { label, color, figure, ink: "dark" } }));

/**
 * Motion: the theme's level is `refined` (index.ts; `MOTION_LEVEL_RULES` sets every kit body section this file leaves
 * alone: the banner and the story unmask and drift, the newsletter unmasks, the rest blurs in). Two sections set their own: the hero's words
 * fade as it leaves the screen (they are on screen at load, so no entrance), and the age tiles scale in, one after
 * another, as if growing.
 */
export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: SHOP, layout: "inline", tone: "page", motion_scroll: "fade-exit" }),
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "grid-rail", shape: "portrait", label: "below", align: "center", categories: { source: "all", limit: 4 } }),
  // Its items and link follow the journey (`primary` in index.ts): the newest four. Tall white frames on butter panels.
  section("products", productsGrid(), { card_style: "shelf", photo_ratio: "portrait", wishlist: true, align: "center" }),
  section("ages", ageStrip(), { link: SHOP, align: "center", motion_entrance: "scale" }, ageBlocks),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "wide", tone: "page", button_style: "link" }),
  // The store's 3rd category, three across (the row rule: every demo category holds three products). In the demo it
  // holds none of the main grid's or the library grid's products.
  lib("products-category-carousel", { lists: [{ offset: 2 }, { categoryIndex: 3, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("story", story({ mediaSide: "start" }), { link: SHOP, layout: "circle", media_side: "start", tone: "shelf", button_style: "outline" }),
  // The four most ordered: never one of the main grid's newest four in the demo. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", limit: 4 }],
    text: { "وصل حديثًا": L("الأكثر طلبًا", "Most ordered"), "أحدث المنتجات في المتجر.": L("القطع التي يختارها العملاء أكثر.", "The pieces customers choose most.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "stack", tone: "tint", frame: "card" }),
];

/** Words this theme writes itself that name no trade, so they stay with every pack: shop labels and the age groups. */
export const NEUTRAL: readonly string[] = [
  "products-grid.text.وصل حديثًا",
  "products-grid.text.أحدث المنتجات في المتجر.",
  ...AGES.map((_, i) => `ages.age.${i}.label`),
];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const PLACES = [0, 1, 2, 3];

/**
 * Slot → setting. The kit defaults, with these changes:
 * - the hero has no phone crop (the inline layout draws none); its headline runs on through `custom.hero-mid` and
 *   `custom.hero-end`, its second small photo is `photos.hero.tall`, its eyebrow is the content's, and its chips are
 *   the header links (`nav`); all optional but the second photo, so a pack without them shows its title alone;
 * - the category line is optional;
 * - the wide rail is the kit's banner (a `story`), its eyebrow optional;
 * - the About photo is the content's own (`photos.about`), else the story's.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading_mid": optional("custom.hero-mid"),
  "hero.heading_end": optional("custom.hero-end"),
  "hero.image_2": optional("photos.hero.tall"),
  ...Object.fromEntries(PLACES.flatMap((i) => [[`hero.chip.${i}.label`, optional(`nav.${i}.label`)], [`hero.chip.${i}.link`, optional(`nav.${i}.href`)]])),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...storyBinds(),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
