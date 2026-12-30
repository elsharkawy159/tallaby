/**
 * Mirah's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, the form kind): the
 * copy lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, nine sections, a makeup shopper's walk (what kind of product, what
 * just arrived, which colour and where it lives, the vanity in words, one
 * kind in full, the tools, more new products, news by letter):
 *   1. hero          split on the ultraviolet panel: the words, and the photo on a lilac stage with a compact circle
 *   2. collections   the eight kinds as tall tiles, four across beside a heading column (a rail on a phone)
 *   3. products      the four newest (journey), kit grid, centred cards on a 3:4 frame, quick links to the categories
 *   4. shades        THE SHADE WALL, the signature (sections/shade-wall.ts): four colour families on the dark band,
 *                    each headed by a link to its category
 *   5. story         the vanity in a round photo in a ring, the words beside it (photo-led break)
 *   6. products-category-carousel   the store's 4th category (nail polish), three across (library)
 *   7. banner        brushes in a cup, a wide photo beside the words, on the powder band (photo-led break)
 *   8. products-grid the library grid: the next four newest, none of the main grid's (2 across on a tablet)
 *   9. newsletter    a paper card over the swatch photo, last; the palette footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts); the shade wall's heading rises word by word.
 * No React here.
 */
import { L } from "../../../designs/_kit";
import type { LiquidPage } from "../../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds,
  type Bind,
} from "../../kit/bind";
import { kitSections } from "../../kit/compose";
import { aboutPage } from "../../kit/sections/about-page";
import { collectionGrid } from "../../kit/sections/collection-grid";
import { contactPage } from "../../kit/sections/contact-page";
import { faqPage } from "../../kit/sections/faq-page";
import { headerSection } from "../../kit/sections/header";
import { heroSplit } from "../../kit/sections/hero-split";
import { newsletter } from "../../kit/sections/newsletter";
import { productsGrid } from "../../kit/sections/products-grid";
import { story } from "../../kit/sections/story";
import { themeLib, type ThemeSection } from "../../kit/theme";
import { paletteFooter } from "./sections/footer";
import { SHADE_COLOURS, SHADE_FAMILIES, SHADES_PER_FAMILY, shadeWall } from "./sections/shade-wall";
import { MIRAH_KEY, RADIUS } from "./theme";

const section = kitSections(MIRAH_KEY);
const lib = themeLib(MIRAH_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("centered"), { show_wishlist: true });
/** The theme's own footer: an open eyeshadow palette over the brand colour (`sections/footer.ts`). */
export const FOOTER = paletteFooter();

export const HOME: readonly ThemeSection[] = [
  // The words on the ultraviolet panel; the products standing on a lilac stage, a compact circle at its corner.
  section("hero", heroSplit({ mediaSide: "end" }), { link: NEW, media_side: "end", frame: "panel", tone: "brand", image_shape: "stage", accent_shape: true }),
  // Eight kinds as tall tiles, four across beside the heading on a computer, swiped on a phone.
  section("collections", collectionGrid({ columns: 4 }), { link: SHOP, layout: "grid-rail", columns: 4, shape: "portrait", label: "below", head: "start", categories: { source: "all", limit: 8 } }),
  // Its items and link follow the journey (`primary` in index.ts). Centred cards on a 3:4 frame of the acrylic stage.
  section("products", productsGrid(), { card_style: "centered", photo_ratio: "portrait", links: "categories", links_style: "underline", all_position: "foot" }),
  // The signature: its families are the store's first four categories (the section's default list), on the dark band.
  // The colours are layout (a seller types their own); their names are copy, bound from the content.
  section("shades", shadeWall(), { ...SHADE_COLOURS, section_tone: "dark", motion_entrance: "words" }),
  // The vanity, in a round photo in a ring beside the words.
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "circle", media_side: "start", tone: "page", button_style: "outline" }),
  // The store's 4th category (nail polish in the demo), three across: none of them is in either grid (the row rule).
  // The 4th at most, so a store with only four categories still fills the row.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "split", ratio: "landscape", media_side: "end", tone: "shelf", button_style: "link" }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("منتجات أخرى وصلت حديثًا", "More new arrivals"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
    nodes: { "المنتجات": { tablet: { columns: 2 } } },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "banner", tone: "page", frame: "band" }),
];

/** Generic shop words this theme writes over a library design: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the split hero shows one photo on its stage, no phone crop;
 * - the category line is optional;
 * - the shade wall's heading and every shade name are the theme's own
 *   `custom` slots, all optional (a pack without them shows the colours with
 *   no names, under the store's category names); the colours are the
 *   section's own `color` settings, never copy;
 * - the story's eyebrow is optional, as is the banner's;
 * - the newsletter's photo and its description are the theme's own, optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "shades.heading": optional("custom.shades-title"),
  ...Object.fromEntries(
    range(SHADE_FAMILIES).flatMap((f) => range(SHADES_PER_FAMILY).map((n) => [`shades.shade_${f}_${n}_name`, optional(`custom.shade-${f}-${n}`)])),
  ),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  "newsletter.image": optional("photos.custom.newsletter"),
  "newsletter.image_alt": optional("custom.newsletter-alt"),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
