/**
 * Raff (`raff`, «رفّ», a shelf): books and stationery, a flagship theme
 * (ROADMAP F-179). Built, not released.
 *
 * Concept: a bookshop table. The page opens like a book, on its endpaper and
 * title page, and the store's covers lie face up on a table, where each one
 * straightens when it is pointed at.
 *
 * - Colour: ink violet `#372f86` (primary), newsprint `#f7edc8` (page), old
 *   paper `#ecdca6` (shelf), night ink `#1d1838` (text), marigold `#f5b335`
 *   (accent, under ink text); coral, sky, rose and the beech table are
 *   section settings.
 * - Type: Scheherazade New bold, a book hand, at title-page size over Noto
 *   Sans Arabic; Lora heads the English store.
 * - Device: parts of a book: ribbon bookmark, endpaper, folded page corner,
 *   ruled lines, the edges of the pages.
 * - Home: endpaper and title page with a ribbon between them, a contents
 *   page with dotted leaders, the table (signature), a pile of spines on a
 *   library desk, pages with folded corners, an open picture book, a ruled
 *   exercise book, newsletter on a bookplate.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { bookplate, bookTable, contentsPage, foldedPages, mastheadHeader, pageEdgeFooter, pictureSpread, ruledBook, spinePile, titlePage } from "./sections";

const RADIUS = 3;
const { section, pages } = flagshipParts(KEY, RADIUS);

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("رفّ", "Raff"),
  description: L(
    "كتب وأدوات مكتبية: صفحة عنوان كبيرة وشريط قراءة، وأغلفة كتبك فوق طاولة، وأقسامك فهرس كتاب.",
    "Books and stationery: a large title page with a ribbon bookmark, your covers laid on a table, and your categories as a contents page.",
  ),
  category: "books",
  style: ["warm", "playful"],
  sortOrder: 35,
  changelog: "Raff v1.",
  palette: ["#372f86", "#f7edc8", "#f5b335", "#f0835c"],
  colors: { primary: "#372f86", secondary: "#ecdca6", background: "#f7edc8", foreground: "#1d1838", muted: "#574d5c", border: "#dccb93", accent: "#f5b335" },
  fonts: { heading: "Scheherazade New", body: "Noto Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 6 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", mastheadHeader(), { tone: "paper", logo_place: "center", nav: "pages", cats: "none" }),
  footer: section("footer", pageEdgeFooter(), { tone: "ink" }),
  home: [
    section("hero", titlePage(), { link: "/products" }),
    section("collections", contentsPage()),
    section("products", bookTable(), { link: "/products" }),
    section("pile", spinePile(), { link: "/products?sort=popularity" }),
    section("corners", foldedPages(), { link: "/products" }),
    section("spread", pictureSpread(), { link: "/products" }),
    section("ruled", ruledBook(), { link: "/products" }),
    section("newsletter", bookplate(), { form: "newsletter", layout: "stack", form_layout: "stacked", tone: "page" }),
  ],
  pages,
  demo: DEMO,
  content: CONTENT,
  bind: {
    ...PAGE_BINDS,
    "hero.heading": "hero.title",
    "hero.line": "hero.line",
    "hero.button": "hero.cta",
    "hero.image": "photos.hero.wide",
    "hero.image_alt": "hero.alt",
    "collections.heading": "categories.title",
    "products.heading": "products.primary.title",
    ...OWN.bind,
  },
  primary: "newest",
});

export const RAFF: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Lora";
    return config;
  },
};
