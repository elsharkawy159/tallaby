/**
 * Haql («حقل», flagship theme): farm supplies.
 *
 * - Concept: a ploughed field on planting day. One loaded wheelbarrow rolls
 *   over it and one thin black drip pipe waters it, from the header to the last
 *   furrow.
 * - Colour: clay page, baked-clay shelf, whole bands of wet soil brown, black
 *   pipe, and sprout green for prices, buttons and the watered strip.
 * - Type: Mada at its heaviest over Cairo.
 * - Device: furrows (parallel curved lines), the drip pipe with its drippers,
 *   and the pointed plant label that carries a price.
 * - Home: the wheelbarrow with its track and planted row behind it, categories
 *   in the wet rings under the drippers, products planted along curved furrows
 *   (the signature), tools standing in the ground, a green watered strip, a
 *   plug tray, a list round a circular field, a tall sprout beside the form.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { barrowHero, dripLine, lastFurrows, pipeHeader, plantedFurrows, plugTray, roundField, sproutNewsletter, standingTools, wateredStrip } from "./sections";

const RADIUS = 18;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const HAQL: TemplateDefinition = defineTheme({
  key: KEY,
  version: 1,
  name: L("حقل", "Haql"),
  description: L(
    "مستلزمات زراعية: أرض محروثة يمر بها أنبوب ري أسود، والمنتجات مزروعة في خطوطها وأسعارها على بطاقات خضراء.",
    "Farm supplies: a ploughed field with one black drip pipe, products planted along its furrows and prices on green plant labels.",
  ),
  category: "business",
  style: ["bold", "warm"],
  sortOrder: 47,
  changelog: "Haql v1.",
  palette: ["#7a3414", "#f0dac8", "#b9e04d", "#e2b998"],
  colors: { primary: "#7a3414", secondary: "#e2b998", background: "#f0dac8", foreground: "#26130b", muted: "#5b3827", border: "#d3ab8b", accent: "#b9e04d" },
  fonts: { heading: "Mada", body: "Cairo" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", pipeHeader(), { tone: "paper", logo_place: "start", cats: "none", nav: "pages" }),
  footer: section("footer", lastFurrows(), { tone: "ink" }),
  home: [
    section("hero", barrowHero(), { link: "/products" }),
    section("collections", dripLine()),
    section("products", plantedFurrows(), { link: "/products" }),
    section("tools", standingTools(), { link: "/products" }),
    section("watering", wateredStrip(), { link: "/products" }),
    section("seeds", plugTray(), { link: "/products" }),
    section("animals", roundField(), { link: "/products" }),
    section("newsletter", sproutNewsletter(), { form: "newsletter", layout: "banner", tone: "page", form_layout: "stacked" }),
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
