/**
 * Streetwear's home, pages and binds. Structure and the settings true for
 * every store only (links, toggles, variants, the form kind): the copy lives
 * in `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, nine sections, a drop shopper's journey (what dropped, which kind,
 * what is in it, how it looks worn into the street):
 *   1. hero          editorial poster on black: the headline huge, the photo under it, the drop's sticker
 *   2. collections   the categories as a bento of photo tiles, the name on each photo
 *   3. marquee       the shop's three announcement lines on a black strip, moving slowly
 *   4. products      the four newest pieces (journey), kit grid, framed cards, the drop's name over them
 *   5. banner        one product type set big beside its photo (photo-led break)
 *   6. products-category-carousel   the store's 1st category, a row of 4 (library)
 *   7. gallery       the shop's photo wall, a bento of up to five photos (photo-led break)
 *   8. products-grid the library grid: the next eight newest pieces, so none of the main grid's
 *   9. newsletter    one row on black; the one-line footer closes the page
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, firstOf, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { galleryGrid } from "../kit/sections/gallery-grid";
import { headerSection } from "../kit/sections/header";
import { heroEditorial } from "../kit/sections/hero-editorial";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { textMarquee } from "../kit/sections/text-marquee";
import { themeLib, type ThemeSection } from "../kit/theme";
import { RADIUS, STREETWEAR_KEY } from "./theme";

const section = kitSections(STREETWEAR_KEY);
const lib = themeLib(STREETWEAR_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("bar"));
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroEditorial(), { link: NEW, layout: "poster", tone: "brand" }),
  section("collections", collectionGrid({ columns: 4, layout: "bento", label: "on" }), { link: SHOP }),
  section("marquee", textMarquee(), { size: "large", tone: "brand", separator: "spark" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "framed" }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "inset", tone: "shelf" }),
  lib("products-category-carousel", { lists: [undefined, { categoryIndex: 1, limit: 4 }] }),
  section("gallery", galleryGrid(), { layout: "bento", corners: "square", gap: "tight", network: "instagram" }),
  // The next eight newest pieces: never one of the main grid's four while it shows the newest. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 8 }],
    text: { "وصل حديثًا": L("المزيد من الجديد", "More new in"), "أحدث المنتجات في المتجر.": L("قطع أخرى وصلت حديثًا.", "More pieces that just arrived.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "brand" }),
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
 * - the poster frames the wide photo (no phone crop); its eyebrow, the line
 *   beside it (`hero.note`) and the sticker's three lines (`hero.badges`) are
 *   optional;
 * - the moving strip is the three announcement lines (the 2nd and 3rd optional);
 * - the main grid's eyebrow is the drop's name (`products.primary.eyebrow`), optional;
 * - the banner's eyebrow and button are optional;
 * - the photo wall is the content's lookbook photos (`photos.lookbook.0..4`),
 *   the story photo in the first place when it has none, with its handle and
 *   line (optional).
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero", { tall: false }),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.meta": optional("hero.note"),
  "hero.sticker_top": optional("hero.badges.0"),
  "hero.sticker_big": optional("hero.badges.1"),
  "hero.sticker_bottom": optional("hero.badges.2"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  "marquee.phrase.0.text": "announcement.0",
  "marquee.phrase.1.text": optional("announcement.1"),
  "marquee.phrase.2.text": optional("announcement.2"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  "products.eyebrow": optional("products.primary.eyebrow"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.button": optional("banner.cta"),
  "gallery.heading": optional("lookbook.line"),
  "gallery.handle": optional("lookbook.handle"),
  "gallery.photo.0.image": firstOf("photos.lookbook.0", "photos.story"),
  "gallery.photo.1.image": optional("photos.lookbook.1"),
  "gallery.photo.2.image": optional("photos.lookbook.2"),
  "gallery.photo.3.image": optional("photos.lookbook.3"),
  "gallery.photo.4.image": optional("photos.lookbook.4"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
