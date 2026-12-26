/**
 * Motor (`motor`, «موتور», what Egypt calls a motorcycle): motorcycle gear and
 * parts, a flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a custom-bike garage. A black and copper motorcycle is parked in
 * front of the wall's racing stripes, and the shop's goods hang on a tool
 * board, each inside its own painted outline.
 *
 * - Colour: garage-wall jade `#86bfa5` (a section setting), enamel racing
 *   green `#0f4f3c` (primary), copper `#eb9a5f` (accent, under ink text), bone
 *   `#f1ead9` (page), pale jade `#bfe0d0` (shelf), oil black `#131c18` (ink).
 * - Type: Lalezar, fat as fuel-tank lettering, with a painted outline, over
 *   Readex Pro.
 * - Device: painted outlines around things, a trio of racing stripes, and the
 *   hexagon of a bolt head (every add button is one).
 * - Home: the parked bike with parts pinned to it, categories as the rollers of
 *   a drive chain, the shadow board (signature), helmets on racing stripes,
 *   parts in hexagon nuts, a riding kit laid out from helmet to boots, a tool
 *   chest beside the workshop, newsletter on a number plate.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { chainLinks, helmetStripes, hexNuts, parkedHero, plateNewsletter, ridingKit, shadowBoard, stripeHeader, tankFooter, toolChest } from "./sections";

const RADIUS = 14;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const MOTOR: TemplateDefinition = defineTheme({
  key: KEY,
  version: 1,
  name: L("موتور", "Motor"),
  description: L(
    "ملابس وقطع غيار الدراجات النارية: دراجة بعرض الصفحة أمام خطوط السباق، ولوحة ورشة تُعلّق عليها المنتجات داخل إطار مرسوم حول كل قطعة.",
    "Motorcycle gear and parts: a bike as wide as the page in front of racing stripes, and a workshop board where every product hangs inside its own painted outline.",
  ),
  category: "auto",
  style: ["bold", "classic"],
  sortOrder: 44,
  changelog: "Motor v1.",
  palette: ["#86bfa5", "#0f4f3c", "#eb9a5f", "#131c18"],
  colors: { primary: "#0f4f3c", secondary: "#bfe0d0", background: "#f1ead9", foreground: "#131c18", muted: "#43524a", border: "#cfc8b2", accent: "#eb9a5f" },
  fonts: { heading: "Lalezar", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", stripeHeader(), { tone: "paper", logo_place: "start", cats: "none", nav: "categories" }),
  footer: section("footer", tankFooter(), { tone: "brand" }),
  home: [
    section("hero", parkedHero(), { link: "/products" }),
    section("collections", chainLinks(), { link: "/products" }),
    section("products", shadowBoard(), { link: "/products" }),
    section("helmets", helmetStripes(), { link: "/products" }),
    section("parts", hexNuts(), { link: "/products" }),
    section("kit", ridingKit(), { link: "/products" }),
    section("bench", toolChest(), { link: "/products" }),
    section("newsletter", plateNewsletter(), { form: "newsletter", layout: "banner", tone: "page", form_layout: "stacked" }),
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
