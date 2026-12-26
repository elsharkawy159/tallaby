/**
 * Safra (`safra`, «سَفرة», a trip): suitcases, backpacks and travel gear, a
 * flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: an airport at sunset, from the departures board to the baggage
 * belt. A giant suitcase stands on the belt and its raised handle parts the
 * heading.
 *
 * - Colour: tangerine sky `#ff8b2b` and its paler bands (section settings),
 *   airline blue `#0b4f9e` (primary), night `#0b1736` (ink), taxiway yellow
 *   `#ffd21f` (accent, under ink text), runway grey-blue `#d3deea` (page),
 *   apricot `#ffd9b0` (shelf).
 * - Type: Almarai at 800, the plain wide letters of airport signs, over
 *   Readex Pro; DM Sans heads the English store.
 * - Device: the boarding pass (perforation, notches, bars), the luggage tag on
 *   its strap, and flat sunset stripes.
 * - Home: suitcase between the heading's words, categories in lit dots on a
 *   departures board, the baggage belt with a tray per product (signature),
 *   a packing list whose boxes add to the cart, two tall boarding passes,
 *   bags in plane windows, luggage tags, newsletter on a tag; the footer is
 *   the sunset sky again.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { baggageBelt, departures, luggageTags, packingList, planeWindows, signHeader, skyFooter, suitcaseHero, tagNewsletter, twoPasses } from "./sections";

const RADIUS = 14;
const { section, pages } = flagshipParts(KEY, RADIUS);

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("سَفرة", "Safra"),
  description: L(
    "حقائب ومستلزمات سفر: حقيبة عملاقة بين كلمات العنوان، ولوحة رحلات للأقسام، وسير حقائب يحمل المنتجات.",
    "Luggage and travel gear: a giant suitcase between the heading's words, a departures board of categories, and a baggage belt that carries the products.",
  ),
  category: "shoes-bags",
  style: ["bold", "playful"],
  sortOrder: 40,
  changelog: "Safra v1.",
  palette: ["#ff8b2b", "#0b4f9e", "#ffd21f", "#0b1736"],
  colors: { primary: "#0b4f9e", secondary: "#ffd9b0", background: "#d3deea", foreground: "#0b1736", muted: "#3d4a66", border: "#b3c3d5", accent: "#ffd21f" },
  fonts: { heading: "Almarai", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", signHeader(), { tone: "paper", logo_place: "start", cats: "none", nav: "categories" }),
  footer: section("footer", skyFooter(), { tone: "shelf" }),
  home: [
    section("hero", suitcaseHero(), { link: "/products" }),
    section("collections", departures()),
    section("products", baggageBelt(), { link: "/products" }),
    section("packing", packingList(), { link: "/products" }),
    section("trips", twoPasses()),
    section("windows", planeWindows(), { link: "/products" }),
    section("tags", luggageTags(), { link: "/products?sort=popularity" }),
    section("newsletter", tagNewsletter(), { form: "newsletter", layout: "banner", tone: "page", form_layout: "stacked" }),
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

export const SAFRA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "DM Sans";
    return config;
  },
};
