/**
 * Mazag (`mazag`, «مزاج», a mood and a treat): coffee bars that sell drinks,
 * pastries and beans, a flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a neighbourhood coffee bar with a cobalt tiled counter. The drink
 * stands on the counter, and the order comes as a printed ticket.
 *
 * - Colour: cobalt `#1f3fae` (primary, and the tiles), oat `#f1eadd` (page),
 *   deep oat `#e3d6c0` (shelf), blue ink `#121a3a`, crema `#f4a55c` (accent,
 *   always under ink text).
 * - Type: Zain bold over IBM Plex Sans Arabic.
 * - Device: square glazed tiles with light grout, drawn in CSS.
 * - Home: glass on the counter, category tiles, pastry case, order ticket
 *   (signature), bean bags, the bar, newsletter; a tiled counter ends the page.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { headerBand } from "../kit/sections/header-band";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { beanBags, categoryTiles, counterFooter, counterHero, cremaNewsletter, orderTicket, pastryCase, theBar } from "./sections";

const RADIUS = 10;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const MAZAG = defineTheme({
  key: KEY,
  version: 1,
  name: L("مزاج", "Mazag"),
  description: L("مقهى ومحمصة: كوب على منضدة من البلاط الأزرق، وواجهة مخبوزات زجاجية، والمنتجات مطبوعة على ورقة طلب.", "Coffee bars and roasters: a tall glass on a cobalt tiled counter, a glass pastry case, and products printed on an order ticket."),
  category: "sweets",
  style: ["bold", "classic"],
  sortOrder: 12,
  changelog: "Mazag v1.",
  palette: ["#1f3fae", "#f4a55c", "#f1eadd", "#121a3a"],
  colors: { primary: "#1f3fae", secondary: "#e3d6c0", background: "#f1eadd", foreground: "#121a3a", muted: "#4d4a58", border: "#d3c5ad", accent: "#f4a55c" },
  fonts: { heading: "Zain", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "side", surface: "flat", band: "brand" },
  card: "outline",
  header: section("header", headerBand(), { tone: "paper", logo_place: "start", cats: "phone" }),
  footer: section("footer", counterFooter(), { tone: "ink" }),
  home: [
    section("hero", counterHero(), { link: "/products" }),
    section("collections", categoryTiles()),
    section("case", pastryCase(), { link: "/products" }),
    section("products", orderTicket(), { link: "/products" }),
    section("beans", beanBags(), { link: "/products" }),
    section("bar", theBar(), { link: "/products" }),
    section("newsletter", cremaNewsletter(), { form: "newsletter", layout: "split", tone: "shelf" }),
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
