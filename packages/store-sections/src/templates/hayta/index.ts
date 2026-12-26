/**
 * Hayta (`hayta`, «حيطة», a wall): T-shirts, hoodies and streetwear, a
 * flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a street wall under layers of pasted posters. The heading has one
 * poster per word, a hoodie bursts out of its sheet, and every product is
 * printed as a poster of its own.
 *
 * - Colour: concrete `#d9dcdd` (page), poster cobalt `#0b36d8` (primary),
 *   fluorescent pink `#ff6fb5` (accent, under ink text), paste paper `#f4efe2`
 *   (shelf), printing ink `#121317`; yellow and green posters are section
 *   settings.
 * - Type: Changa at its heaviest, squeezed to three quarters like the wood
 *   type of gig posters, over IBM Plex Sans Arabic; Poppins heads the English
 *   store the same way.
 * - Device: pasted paper: torn white edges, halftone, tape, staples, folds,
 *   and spray paint.
 * - Home: poster words around a hoodie, stickers on a roller shutter, the wall
 *   (signature), a gig poster of products, flyers with tear-off strips, a
 *   sprayed brick wall, a folded sheet, newsletter on pink paper.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { foldedSheet, gigPoster, lastPoster, pastedHeader, pastedNewsletter, posterHero, posterWall, shutterStickers, sprayWall, tearFlyers } from "./sections";

const RADIUS = 0;
const { section, pages } = flagshipParts(KEY, RADIUS);

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("حيطة", "Hayta"),
  description: L(
    "تيشيرتات وهوديز وملابس شارع: حائط من الملصقات الممزقة لكل منتج فيه ملصقه، وأقسام على باب محل، وإعلانات بقصاصات تُقطع.",
    "T-shirts, hoodies and streetwear: a wall of torn posters where every product has its own, categories as stickers on a shop shutter, and flyers with tear-off strips.",
  ),
  category: "fashion",
  style: ["bold", "playful"],
  sortOrder: 39,
  changelog: "Hayta v1.",
  palette: ["#0b36d8", "#ff6fb5", "#ffe03a", "#d9dcdd"],
  colors: { primary: "#0b36d8", secondary: "#f4efe2", background: "#d9dcdd", foreground: "#121317", muted: "#474b52", border: "#b6babd", accent: "#ff6fb5" },
  fonts: { heading: "Changa", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1520,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", pastedHeader(), { tone: "shelf", logo_place: "start", announce: "moving", nav: "categories", cats: "none" }),
  footer: section("footer", lastPoster(), { tone: "brand" }),
  home: [
    section("hero", posterHero(), { link: "/products" }),
    section("collections", shutterStickers()),
    section("products", posterWall(), { link: "/products" }),
    section("gig", gigPoster(), { link: "/products?sort=popularity" }),
    section("flyers", tearFlyers(), { link: "/products" }),
    section("spray", sprayWall(), { link: "/products" }),
    section("fold", foldedSheet(), { link: "/products" }),
    section("newsletter", pastedNewsletter(), { form: "newsletter", layout: "photo", form_layout: "stacked", tone: "page" }),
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

export const HAYTA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Poppins";
    return config;
  },
};
