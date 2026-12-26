/**
 * Misk (`misk`, «مسك», musk): perfume, oud and incense, a flagship theme
 * (ROADMAP F-179). Built, not released.
 *
 * Concept: a dark perfume boutique where one lamp shines through the glass.
 * White packshots are multiplied onto the lamp's glow, so every bottle of the
 * store looks lit from behind.
 *
 * - Colour: plum black `#1b0d13` (ink and most bands), wine `#6b1431`
 *   (primary), lamp gold `#e3b062` (accent, under ink text), bone `#eeeae4`
 *   (page), stone `#ddd5cc` (shelf). Nothing else.
 * - Type: Amiri, a high-contrast naskh, over Alexandria in light weights;
 *   Cormorant Garamond heads the English store.
 * - Device: light: glows, a slanted beam, hairlines and long shadows. No
 *   round corner anywhere.
 * - Home: the crystal bottle between the heading's two halves, categories on
 *   plinths with long shadows, the scent pyramid in a cone of light
 *   (signature), a window-lit list, bottles lit from behind, oud on gold,
 *   newsletter on the lit counter.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { counterNewsletter, lampFooter, lampHeader, lampHero, litGallery, oudSmoke, plinths, scentPyramid, windowList } from "./sections";

const RADIUS = 0;
const { section, pages } = flagshipParts(KEY, RADIUS);

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("مسك", "Misk"),
  description: L(
    "عطور وعود وبخور: زجاجة كريستال يعبرها ضوء مصباح واحد، وهرم لأسماء العطور، وأقسام على قواعد بظلال طويلة.",
    "Perfume, oud and incense: one lamp shining through a crystal bottle, a pyramid of scent names, and categories on plinths with long shadows.",
  ),
  category: "beauty",
  style: ["luxe", "minimal"],
  sortOrder: 23,
  changelog: "Misk v1.",
  palette: ["#1b0d13", "#6b1431", "#e3b062", "#eeeae4"],
  colors: { primary: "#6b1431", secondary: "#ddd5cc", background: "#eeeae4", foreground: "#1b0d13", muted: "#5d4d53", border: "#cbc1b7", accent: "#e3b062" },
  fonts: { heading: "Amiri", body: "Alexandria" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "4:5", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "side", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", lampHeader(), { tone: "ink", logo_place: "center", cats: "none" }),
  footer: section("footer", lampFooter(), { tone: "ink" }),
  home: [
    section("hero", lampHero(), { link: "/products" }),
    section("collections", plinths()),
    section("products", scentPyramid(), { link: "/products" }),
    section("warm", windowList(), { link: "/products?sort=popularity" }),
    section("gallery", litGallery(), { link: "/products" }),
    section("oud", oudSmoke(), { link: "/products" }),
    section("newsletter", counterNewsletter(), { form: "newsletter", layout: "banner", tone: "page" }),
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

export const MISK: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Cormorant Garamond";
    return config;
  },
};
