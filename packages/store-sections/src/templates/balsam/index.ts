/**
 * Balsam (`balsam`, «بلسم», balm): pharmacies and personal care, a flagship
 * theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a bright pharmacy counter. Everything comes in a capsule, and the
 * categories are the labelled drawers behind the counter.
 *
 * - Colour: deep teal `#0b5f63` (primary), mint `#bfe9dd` (shelf), clear ice
 *   `#eaf7f4` (page), petrol `#062f36` (ink), soft coral `#ffa48f` (accent,
 *   under ink text).
 * - Type: Readex Pro, whose round ends are capsules too, over Noto Sans Arabic.
 * - Device: the two-tone capsule (hero, cards, buttons, drawer pulls, photo
 *   frames), with a soft plus sign as its pattern.
 * - Home: capsule hero, counter drawers (signature), standing capsules,
 *   morning and evening, a shelf of pills, a plus made of products,
 *   newsletter in a capsule.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { capsuleFooter, capsuleHero, capsuleNewsletter, counterHeader, drawers, pillRows, plusBoard, routine, standingCapsules } from "./sections";

const RADIUS = 28;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const BALSAM = defineTheme({
  key: KEY,
  version: 1,
  name: L("بلسم", "Balsam"),
  description: L(
    "صيدليات وعناية شخصية: كبسولة ضخمة بلونين، وأقسام على شكل أدراج صيدلية، ومنتجات للصباح والمساء.",
    "Pharmacies and personal care: one huge two-tone capsule, categories as pharmacy drawers, and products for morning and evening.",
  ),
  category: "health",
  style: ["bold", "minimal"],
  sortOrder: 14,
  changelog: "Balsam v1.",
  palette: ["#0b5f63", "#ffa48f", "#bfe9dd", "#062f36"],
  colors: { primary: "#0b5f63", secondary: "#bfe9dd", background: "#eaf7f4", foreground: "#062f36", muted: "#38595d", border: "#a5d6c9", accent: "#ffa48f" },
  fonts: { heading: "Readex Pro", body: "Noto Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "brand" },
  card: "framed",
  header: section("header", counterHeader(), { tone: "shelf", logo_place: "center", cats: "none" }),
  footer: section("footer", capsuleFooter(), { tone: "brand" }),
  home: [
    section("hero", capsuleHero(), { link: "/products" }),
    section("collections", drawers()),
    section("products", standingCapsules(), { link: "/products" }),
    section("routine", routine()),
    section("shelf", pillRows(), { link: "/products" }),
    section("aid", plusBoard(), { link: "/products" }),
    section("newsletter", capsuleNewsletter(), { form: "newsletter", layout: "split", form_layout: "stacked", tone: "page" }),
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
