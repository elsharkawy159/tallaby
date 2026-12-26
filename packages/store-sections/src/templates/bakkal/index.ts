/**
 * Bakkal (`bakkal`, «بقّال», the neighbourhood grocer): grocery shops and
 * supermarkets, a flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a supermarket aisle. Goods stand on real shelves, and every price
 * hangs from the shelf edge on a yellow tag.
 *
 * - Colour: supermarket green `#0b6b3a` (primary), price-tag yellow `#ffd400`
 *   (accent, under ink text), cool green-white `#f2f8ee` (page), leaf
 *   `#dcedd0` (shelf), bottle green `#0c2a1b` (ink).
 * - Type: Changa heavy over Cairo; prices as large as shelf labels.
 * - Device: the shelf edge with its lighter lip, and the die-cut price tag.
 * - Home: flyer hero, department tags on a rail, aisles (signature), a
 *   printed produce page, quick rows, newsletter; the footer hangs under a
 *   shelf edge.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { aisles, departments, flyerHero, producePage, quickRows, shelfFooter, shelfHeader, tagNewsletter } from "./sections";

const RADIUS = 6;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const BAKKAL = defineTheme({
  key: KEY,
  version: 1,
  name: L("بقّال", "Bakkal"),
  description: L(
    "بقالة وسوبرماركت: كيس مشتريات كبير، ورفوف تقف عليها المنتجات، وكل سعر على بطاقة صفراء معلّقة في حافة الرف.",
    "Groceries and supermarkets: an overflowing shopping bag, goods standing on shelves, and every price on a yellow tag clipped to the shelf edge.",
  ),
  category: "food",
  style: ["bold", "classic"],
  sortOrder: 13,
  changelog: "Bakkal v1.",
  palette: ["#0b6b3a", "#ffd400", "#dcedd0", "#0c2a1b"],
  colors: { primary: "#0b6b3a", secondary: "#dcedd0", background: "#f2f8ee", foreground: "#0c2a1b", muted: "#44594c", border: "#c3dab4", accent: "#ffd400" },
  fonts: { heading: "Changa", body: "Cairo" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "brand" },
  card: "outline",
  header: section("header", shelfHeader(), { tone: "paper", logo_place: "start", nav: "pages", cats: "always" }),
  footer: section("footer", shelfFooter(), { tone: "ink" }),
  home: [
    section("hero", flyerHero(), { link: "/products" }),
    section("collections", departments()),
    section("aisles", aisles()),
    section("fresh", producePage(), { link: "/products" }),
    section("products", quickRows(), { link: "/products" }),
    section("newsletter", tagNewsletter(), { form: "newsletter", layout: "big", tone: "shelf" }),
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
