/**
 * Shabaka (`shabaka`, «شبكة», a grid and a network): phones and electronics,
 * a flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a drafting sheet. Devices lie on graph paper and are measured, and
 * the price is what the dimension line says.
 *
 * - Colour: electric indigo `#3420e0` (primary), ice cyan `#7de3ff` (accent
 *   and hero, under ink text), blue-black `#0a1220` (ink), pale blue-grey
 *   `#e8eef5` (page), cold steel `#d0dcea` (shelf).
 * - Type: Noto Kufi Arabic, drawn with ruler and compass, over IBM Plex Sans
 *   Arabic, which also draws the figures; Space Grotesk in English.
 * - Device: graph paper, crosshairs, corner brackets and dimension lines.
 * - Home: two measured phones that slide apart, the device grid (signature),
 *   phones on one baseline, a numbered parts drawing of earbuds, a tablet with
 *   its projections, watches side by side, bracketed best sellers, newsletter
 *   in a drawing's title block.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { deviceGrid, focusCards, lineup, measuredFooter, measuredHero, partsDrawing, projections, sheetHeader, sideBySide, titleBlock } from "./sections";

const RADIUS = 0;
const { section, pages } = flagshipParts(KEY, RADIUS);

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("شبكة", "Shabaka"),
  description: L(
    "هواتف وإلكترونيات: أجهزة على ورق رسم هندسي، وأسعار على خطوط القياس، وشبكة تجمع الأقسام والمنتجات.",
    "Phones and electronics: devices on drafting paper, prices on dimension lines, and one grid of categories and products.",
  ),
  category: "electronics",
  style: ["minimal", "bold"],
  sortOrder: 24,
  changelog: "Shabaka v1.",
  palette: ["#3420e0", "#7de3ff", "#e8eef5", "#0a1220"],
  colors: { primary: "#3420e0", secondary: "#d0dcea", background: "#e8eef5", foreground: "#0a1220", muted: "#42526a", border: "#aebed2", accent: "#7de3ff" },
  fonts: { heading: "Noto Kufi Arabic", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "side", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", sheetHeader(), { tone: "paper", logo_place: "start", cats: "none" }),
  footer: section("footer", measuredFooter(), { tone: "ink" }),
  home: [
    section("hero", measuredHero(), { link: "/products" }),
    section("products", deviceGrid(), { link: "/products" }),
    section("lineup", lineup(), { link: "/products" }),
    section("parts", partsDrawing(), { link: "/products" }),
    section("views", projections(), { link: "/products" }),
    section("compare", sideBySide(), { link: "/products" }),
    section("focus", focusCards(), { link: "/products?sort=popularity" }),
    section("newsletter", titleBlock(), { form: "newsletter", layout: "banner", form_layout: "stacked", tone: "page" }),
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
    "products.heading": "products.primary.title",
    ...OWN.bind,
  },
  primary: "newest",
});

export const SHABAKA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Space Grotesk";
    return config;
  },
};
