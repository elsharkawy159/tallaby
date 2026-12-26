/**
 * Taaqa (`taaqa`, «طاقة», energy): sports supplements and gym gear, a
 * flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: the free-weights wall of a gym. Products hang as weight plates on
 * a steel bar, over black rubber and concrete.
 *
 * - Colour: rubber black `#141414` (ink), signal orange `#ff5a1f` (accent,
 *   always under ink text), burnt orange `#b32f00` (primary), concrete
 *   `#e9e9e5` (page), steel `#dbdcd7` (shelf).
 * - Type: Rubik at 900, as wide as the page, over Cairo.
 * - Device: the weight plate's rings, rubber-floor speckle and a thin hazard
 *   stripe. No round corners apart from plates.
 * - Home: tub over a moving word, the rack (signature), category bars, a duel
 *   of two categories, black-ruled grid, shaker and gear, newsletter.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { categoryBars, duel, gymFooter, gymHeader, gymNewsletter, rack, ruledGrid, shakerBand, tubHero } from "./sections";

const RADIUS = 2;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const TAAQA = defineTheme({
  key: KEY,
  version: 1,
  name: L("طاقة", "Taaqa"),
  description: L(
    "مكملات رياضية وأدوات تمرين: علبة كبيرة أمام كلمة بعرض الصفحة، ومنتجات على شكل أقراص أوزان على بار حديدي.",
    "Sports supplements and gym gear: a big tub over a word as wide as the page, and products as weight plates on a steel bar.",
  ),
  category: "health",
  style: ["bold", "minimal"],
  sortOrder: 15,
  changelog: "Taaqa v1.",
  palette: ["#141414", "#ff5a1f", "#dbdcd7", "#b32f00"],
  colors: { primary: "#b32f00", secondary: "#dbdcd7", background: "#e9e9e5", foreground: "#141414", muted: "#4a4a47", border: "#bfc0ba", accent: "#ff5a1f" },
  fonts: { heading: "Rubik", body: "Cairo" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "side", surface: "flat", band: "brand" },
  card: "outline",
  header: section("header", gymHeader(), { tone: "ink", logo_place: "start", cats: "none" }),
  footer: section("footer", gymFooter(), { tone: "ink" }),
  home: [
    section("hero", tubHero(), { link: "/products" }),
    section("products", rack(), { link: "/products" }),
    section("collections", categoryBars()),
    section("duel", duel()),
    section("grid", ruledGrid(), { link: "/products?sort=popularity" }),
    section("shaker", shakerBand(), { link: "/products" }),
    section("newsletter", gymNewsletter(), { form: "newsletter", layout: "photo", form_layout: "stacked", tone: "page" }),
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
