/**
 * Atheer's home, pages and binds. Structure and the settings true for every
 * store only (links, toggles, variants, the form kind): the copy lives in
 * `CONTENT` (demo.ts) or a niche pack and reaches a section through `BIND`.
 *
 * Home, eight sections, an audio buyer's journey (which device, what people
 * order, what to check, one kind in depth, more of the shop):
 *   1. hero          full, video: white headphones on a stand behind the centred words (the poster on a phone or with reduced motion)
 *   2. collections   the devices as round photos, centred
 *   3. products      the four newest (journey), kit grid, plain cards on the cool shelf
 *   4. story         the white desk beside what every device's page lists (photo-led break)
 *   5. products-category-carousel   the store's 1st category (library)
 *   6. banner        a wide photo with its words (photo-led break)
 *   7. products-grid the library grid: the best sellers
 *   8. newsletter    a letter-like sign-up with the topics to choose, last
 * The video is the theme's own (a `video_url` setting; a photo slot cannot
 * hold it): Pexels 8004701, checked by eye 2026-10-28. No React here.
 */
import { L } from "../../designs/_kit";
import type { LiquidPage } from "../_liquid";
import { KIT_COUNTS } from "../editions/kit";
import {
  aboutBinds, bannerBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, heroBinds, newsletterBinds, optional, productsBinds, storyBinds,
  type Bind,
} from "../kit/bind";
import { kitSections } from "../kit/compose";
import { aboutPage } from "../kit/sections/about-page";
import { collectionGrid } from "../kit/sections/collection-grid";
import { contactPage } from "../kit/sections/contact-page";
import { faqPage } from "../kit/sections/faq-page";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { heroFull } from "../kit/sections/hero-full";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { story } from "../kit/sections/story";
import { pexelsVideo } from "../library-template";
import { themeLib, type ThemeSection } from "../kit/theme";
import { ELECTRONICS_LUXE_KEY, RADIUS } from "./theme";

const section = kitSections(ELECTRONICS_LUXE_KEY);
const lib = themeLib(ELECTRONICS_LUXE_KEY, RADIUS);
const SHOP = "/products";
const BEST = "/products?sort=popularity";
const VIDEO = pexelsVideo(8004701, "8004701-uhd_2560_1440_25fps.mp4");

export const HEADER = section("header", headerSection("centered"));
export const FOOTER = footerSection("line");

export const HOME: readonly ThemeSection[] = [
  section("hero", heroFull(), { media: "video", video: VIDEO, link: SHOP, link2: BEST, button2: L("الأكثر طلبًا", "Best sellers"), button2_style: "outline", align: "center", height: "banner" }),
  section("collections", collectionGrid({ columns: 3, shape: "circle" }), { link: SHOP, align: "center" }),
  // Its items and link follow the journey (`primary` in index.ts, or the pack's).
  section("products", productsGrid(), { card_style: "plain", tone: "shelf", align: "center" }),
  section("story", story({ mediaSide: "start" }), { link: "/about", layout: "split", ratio: "square", button_style: "link" }),
  lib("products-category-carousel", { lists: [{ offset: 0 }, { categoryIndex: 1, limit: 4 }] }),
  section("banner", story({ mediaSide: "end" }), { link: SHOP, layout: "overlap" }),
  // The best sellers, next to the newest four. Its generic labels say so (`NEUTRAL`).
  lib("products-grid", {
    lists: [{ source: "best-sellers", limit: 8 }],
    links: { "/products": BEST },
    text: { "وصل حديثًا": L("الأكثر طلبًا", "Best sellers"), "أحدث المنتجات في المتجر.": L("المنتجات الأكثر طلبًا في المتجر.", "The shop's most ordered products.") },
  }),
  section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "page", frame: "ruled" }),
];

/** Generic shop labels this theme writes itself: they name no trade, so they stay with every pack. */
export const NEUTRAL: readonly string[] = ["hero.button2", "products-grid.text.وصل حديثًا", "products-grid.text.أحدث المنتجات في المتجر."];

export const PAGES: readonly LiquidPage[] = [
  { slug: "about", name: L("من نحن", "About us"), sections: [section("about", aboutPage())] },
  { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", contactPage()), lib("contact-form", { form: "contact" })] },
  { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", faqPage())] },
];

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * Slot → setting. The kit's binds where they fit, and:
 * - the hero's photo is the video's poster (shown on a phone, before the
 *   video plays and with reduced motion); its eyebrow is optional;
 * - the category line and the main grid's line are optional;
 * - the story's eyebrow and button, the banner's eyebrow and button are optional;
 * - the sign-up's topics are `newsletter.interests`, optional.
 */
export const BIND: Bind = {
  ...headerBinds(),
  ...heroBinds("hero"),
  "hero.eyebrow": optional("hero.eyebrow"),
  ...collectionBinds(),
  "collections.line": optional("categories.line"),
  ...productsBinds(),
  "products.line": optional("products.primary.line"),
  ...storyBinds(),
  "story.eyebrow": optional("story.eyebrow"),
  "story.button": optional("story.cta"),
  ...bannerBinds(),
  "banner.eyebrow": optional("banner.eyebrow"),
  "banner.button": optional("banner.cta"),
  ...newsletterBinds(),
  ...Object.fromEntries(range(KIT_COUNTS.interests).map((i) => [`newsletter.topic.${i}.label`, optional(`newsletter.interests.${i}`)])),
  ...footerBinds(),
  ...aboutBinds(),
  ...contactBinds(),
  ...faqBinds(),
};
