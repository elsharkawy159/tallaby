/**
 * Dukkan (`dukkan`, «دكّان», a corner shop): general stores that sell many
 * unrelated things, a flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: the entrance of a big store. A floor directory says where
 * everything is, and every number and price is a die-cut sticker. It is made
 * for any photos: no trade picture but the hero's basket, and each photo fills
 * a calm frame.
 *
 * - Colour: hot magenta `#c20e63` (primary), mint `#74f0c0` (accent, under ink
 *   text), aubergine `#2a0b36` (ink), apricot white `#fff4ea` (page), peach
 *   `#ffe7d3` (shelf); tangerine `#ff9142` is a section setting.
 * - Type: Cairo at its heaviest over Tajawal.
 * - Device: die-cut stickers: bursts, rounds and tickets.
 * - Home: dashboard hero, floor directory (signature), numbered chart, rooms,
 *   sticker sheet, two counters, newsletter on a ticket.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { chart, dashboardHero, directory, rooms, stickerFooter, stickerSheet, ticketHeader, ticketNewsletter, twoCounters } from "./sections";

const RADIUS = 22;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const DUKKAN = defineTheme({
  key: KEY,
  version: 1,
  name: L("دكّان", "Dukkan"),
  description: L(
    "متجر عام لكل المنتجات: لوحة رئيسية فيها البحث وأحدث المنتجات، ودليل أقسام مرقّم كدليل المتاجر الكبيرة، وأسعار على ملصقات.",
    "A general store for every kind of product: a dashboard with search and the newest products, a numbered directory of categories, and prices on stickers.",
  ),
  category: "home",
  style: ["bold", "playful"],
  sortOrder: 22,
  changelog: "Dukkan v1.",
  palette: ["#c20e63", "#74f0c0", "#ff9142", "#2a0b36"],
  colors: { primary: "#c20e63", secondary: "#ffe7d3", background: "#fff4ea", foreground: "#2a0b36", muted: "#604660", border: "#f0cfb8", accent: "#74f0c0" },
  fonts: { heading: "Cairo", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "cover", background: "#ffffff", padding: 0 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "side", surface: "shelf", band: "brand" },
  card: "framed",
  header: section("header", ticketHeader(), { tone: "paper", logo_place: "start", cats: "none" }),
  footer: section("footer", stickerFooter(), { tone: "ink" }),
  home: [
    section("hero", dashboardHero(), { link: "/products" }),
    section("collections", directory()),
    section("chart", chart(), { link: "/products?sort=popularity" }),
    section("rooms", rooms()),
    section("products", stickerSheet(), { link: "/products" }),
    section("counters", twoCounters()),
    section("newsletter", ticketNewsletter(), { form: "newsletter", layout: "split", form_layout: "stacked", tone: "page" }),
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
