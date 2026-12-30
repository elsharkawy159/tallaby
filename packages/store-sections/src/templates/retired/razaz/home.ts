/**
 * Razaz's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, list sources, colours, the form kind):
 * the copy lives in `CONTENT` (demo.ts) and reaches a section through `BIND`.
 *
 * Home, eight sections, a mist shopper's walk (which mood, what just arrived,
 * which size, one mood in full, a gift, more new scents, news by letter):
 *   1. hero          split on the peach shelf, edge to edge: the bottle at the start on a rounded stage with a mint
 *                    circle behind it, a badge, the title, line and button beside it
 *   2. collections   THE MOOD PICKER, the signature (sections/mood-picker.ts): the store's first four categories as
 *                    pastel mood tiles, each with its notes and a chip naming the category
 *   3. products      the four newest (journey), kit grid, rounded framed cards, white packshots whole at 3:4
 *   4. sizes         THE SIZE GUIDE (sections/size-guide.ts): travel, everyday, gift, photos stepping up on risers
 *                    (photo-led break)
 *   5. products-category-carousel   the store's 4th category (soft musk), three across (library)
 *   6. banner        gift boxes, two-tone: the orchid half and the photo half (photo-led break)
 *   7. products-grid the library grid: the next four newest, none of the main grid's
 *   8. newsletter    words beside the form on a tinted card, last; the riser footer closes the page
 * Motion comes from the theme's level (`motionLevel: "refined"`, index.ts); the moods' heading rises word by word,
 * the size photos and the gift photo unmask, the gift photo drifts. No React here.
 */
import { L } from "../../../designs/_kit";
import type { LiquidPage } from "../../_liquid";
import {
  aboutBinds, bannerBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds,
  type Bind,
} from "../../kit/bind";
import { kitSections } from "../../kit/compose";
import { aboutPage } from "../../kit/sections/about-page";
import { contactPage } from "../../kit/sections/contact-page";
import { faqPage } from "../../kit/sections/faq-page";
import { headerSection } from "../../kit/sections/header";
import { heroSplit } from "../../kit/sections/hero-split";
import { newsletter } from "../../kit/sections/newsletter";
import { productsGrid } from "../../kit/sections/products-grid";
import { story } from "../../kit/sections/story";
import { themeLib, type ThemeSection } from "../../kit/theme";
import { riserFooter } from "./sections/footer";
import { MOOD_COUNT, moodPicker } from "./sections/mood-picker";
import { SIZE_COUNT, sizeGuide } from "./sections/size-guide";
import { RADIUS, RAZAZ_KEY } from "./theme";

const section = kitSections(RAZAZ_KEY);
const lib = themeLib(RAZAZ_KEY, RADIUS);
const SHOP = "/products";
const NEW = "/products?sort=newest";

export const HEADER = section("header", headerSection("bar"), { show_wishlist: true });
/** The theme's own footer: pastel risers over the peach shelf (`sections/footer.ts`). */
export const FOOTER = riserFooter();

/**
 * The moods' tints, in mood order (fresh, sweet, floral, soft musk): mint, peach, pink, lilac. Colours are layout,
 * not copy: they stay with every pack, and the seller changes them in the section.
 */
export const MOOD_COLOURS: readonly string[] = ["#8fd3bf", "#f6b38f", "#f19ab9", "#c3b0ea"];

export const HOME: readonly ThemeSection[] = [
  // The bottle on a rounded stage at the start, edge to edge on the peach shelf, a mint circle behind it.
  section("hero", heroSplit({ mediaSide: "start" }), {
    link: SHOP, media_side: "start", frame: "bleed", tone: "shelf", image_shape: "stage", accent_shape: true, eyebrow_style: "badge",
  }),
  // The signature: the store's first four categories as moods (the section's default list), tinted in mood colours.
  section("collections", moodPicker(), {
    link: SHOP,
    motion_entrance: "words",
    ...Object.fromEntries(MOOD_COLOURS.map((colour, i) => [`mood_${i + 1}_color`, colour])),
  }),
  // Its items and link follow the journey (`primary` in index.ts). Rounded framed cards, white packshots whole at 3:4.
  section("products", productsGrid(), { card_style: "framed", photo_ratio: "portrait", motion_entrance: "blur" }),
  // Travel, everyday, gift: three photos stepping up on risers.
  section("sizes", sizeGuide(), { link: SHOP, motion_entrance: "reveal" }),
  // The store's 4th category (soft musk in the demo), three across: none of them is in either grid (the row rule).
  // Never past the 4th: a store with only four categories would otherwise get an empty row.
  lib("products-category-carousel", { lists: [{ offset: 3 }, { categoryIndex: 4, limit: 3 }], nodes: { "منتجات القسم": { style: { columns: 3 } } } }),
  // Gift boxes: the orchid half with the words, the photo half; the photo drifts.
  section("banner", story({ mediaSide: "end" }), {
    link: SHOP, layout: "two-tone", tone: "brand", media_side: "end", ratio: "square", button_style: "solid", motion_entrance: "reveal", motion_scroll: "parallax",
  }),
  // The next four newest: never one of the main grid's four, for any store. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "newest", offset: 4, limit: 4 }],
    links: { "/products": NEW },
    text: { "وصل حديثًا": L("منتجات أخرى وصلت حديثًا", "More new arrivals"), "أحدث المنتجات في المتجر.": L("منتجات أخرى وصلت إلى المتجر.", "More products that just arrived.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "tint", frame: "card" }),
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
 * - the split hero shows one photo, the tall one (the stage is tall), and an
 *   optional badge (`hero.eyebrow`);
 * - the mood picker's heading and line are the kit's category heading and
 *   line; its moods' names and notes are the theme's own `custom.mood-N-name`
 *   and `-note` slots, all optional (a pack without them shows the
 *   categories' own names, with no notes);
 * - the size guide is the theme's own `custom.sizes-*` and `custom.size-N-*`
 *   slots and `photos.custom.size-N`, all optional: a pack without them hides
 *   the section;
 * - the banner's eyebrow is optional;
 * - the About page reads its own photo (`photos.about`): there is no story.
 */
export const BIND: Bind = {
  ...headerBinds(),
  "hero.eyebrow": optional("hero.eyebrow"),
  "hero.heading": "hero.title",
  "hero.line": "hero.line",
  "hero.button": "hero.cta",
  "hero.image": "photos.hero.tall",
  "hero.image_alt": "hero.alt",
  "collections.heading": "categories.title",
  "collections.line": optional("categories.line"),
  ...Object.fromEntries(
    range(MOOD_COUNT).flatMap((n) => [
      [`collections.mood_${n}_name`, optional(`custom.mood-${n}-name`)],
      [`collections.mood_${n}_note`, optional(`custom.mood-${n}-note`)],
    ]),
  ),
  "collections.button": optional("custom.moods-cta"),
  ...productsBinds(),
  "sizes.heading": optional("custom.sizes-title"),
  "sizes.line": optional("custom.sizes-line"),
  ...Object.fromEntries(
    range(SIZE_COUNT).flatMap((n) => [
      [`sizes.size_${n}_title`, optional(`custom.size-${n}-title`)],
      [`sizes.size_${n}_line`, optional(`custom.size-${n}-line`)],
      [`sizes.size_${n}_image`, optional(`photos.custom.size-${n}`)],
    ]),
  ),
  "sizes.button": optional("custom.sizes-cta"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  ...newsletterBinds(),
  ...footerBinds(),
  ...aboutBinds(),
  // The About page has its own photo (bottles on stepped risers); the theme has no story slot.
  "about.image": "photos.about",
  ...contactBinds(),
  ...faqBinds(),
};
