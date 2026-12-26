/**
 * Nabda (`nabda`, «نبضة», a heartbeat): sneakers, a flagship theme (ROADMAP
 * F-179). Built, not released.
 *
 * Concept: the wall of boxes in a sneaker shop. A shoe flies out of its open
 * box, and every product is a box in the stack, sold from the label on its
 * end panel.
 *
 * - Colour: vermilion `#c42a0e` (primary), mint `#8df0c5` (accent, under ink
 *   text), off-white `#f8f4ea` (shelf), concrete lilac `#ebe9f1` (page), cool
 *   ink `#14121c`: the hero shoe's own colours. The hotter heel red and the
 *   deeper lilac are section settings.
 * - Type: Mada at 900, leaning forward in the reading direction, over Tajawal;
 *   Montserrat heads the English store.
 * - Device: the shoe box: lid line, white sticker, bar code; speed streaks.
 * - Home: shoe out of its box between the heading's two halves, the box wall
 *   as a staircase (signature), leaning category panels under a tape of names,
 *   very wide running cards, an open box with its lid beside it, end labels,
 *   newsletter; the mint footer is a closed box.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { boxFooter, boxWall, endLabels, flyingHero, leaningPanels, lidNewsletter, openBox, streakHeader, wideRail } from "./sections";

const RADIUS = 6;
const { section, pages } = flagshipParts(KEY, RADIUS);

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("نبضة", "Nabda"),
  description: L(
    "أحذية رياضية: حذاء يقفز من علبته، وجدار من علب الأحذية يصعد كالدرج، وكل سعر على ملصق العلبة.",
    "Sneakers: a shoe jumping out of its box, a wall of shoe boxes that climbs like stairs, and every price on the box's label.",
  ),
  category: "shoes-bags",
  style: ["bold", "playful"],
  sortOrder: 31,
  changelog: "Nabda v1.",
  palette: ["#c42a0e", "#8df0c5", "#c9c4dd", "#14121c"],
  colors: { primary: "#c42a0e", secondary: "#f8f4ea", background: "#ebe9f1", foreground: "#14121c", muted: "#4f4b60", border: "#c9c4dd", accent: "#8df0c5" },
  fonts: { heading: "Mada", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", streakHeader(), { tone: "shelf", logo_place: "start", cats: "none" }),
  footer: section("footer", boxFooter(), { tone: "shelf" }),
  home: [
    section("hero", flyingHero(), { link: "/products" }),
    section("products", boxWall(), { link: "/products" }),
    section("collections", leaningPanels()),
    section("runners", wideRail(), { link: "/products" }),
    section("lid", openBox(), { link: "/products" }),
    section("labels", endLabels(), { link: "/products?sort=popularity" }),
    section("newsletter", lidNewsletter(), { form: "newsletter", layout: "photo", form_layout: "stacked", tone: "page" }),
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

export const NABDA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Montserrat";
    return config;
  },
};
