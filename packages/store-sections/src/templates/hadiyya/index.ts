/**
 * Hadiyya (`hadiyya`, «هديّة», a gift): gifts, candles, ceramics and knitting,
 * a flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a gift-wrapping table. The page is a parcel in star paper, torn
 * open to show the box inside, and a satin ribbon runs out of every heading.
 *
 * - Colour: pine `#0f3b30` (ink, and the dark inside of the parcel), ribbon
 *   red `#b8260f` (primary; satin is the same red lit up), pink paper `#ffa9c9`
 *   (accent, under ink text), pale lilac `#e2dbfc` (shelf), mint white
 *   `#ecf8f1` (page); lilac, aqua and lemon papers are section settings.
 * - Type: Marhey, round and soft like a ribbon's loops, over Rubik.
 * - Device: the satin ribbon with its bow, and four papers drawn in CSS:
 *   stars, stripes, dots and checks. The add button is the knot of a bow.
 * - Home: torn parcel hero, categories on paper rolls, a pile of open presents
 *   under bunting (signature), candles in a lit window, ceramics on postage
 *   stamps, knitting in a quilt, best sellers on wide ribbons, a letter.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { labelHeader, letterNewsletter, litWindow, paperRolls, parcelFooter, presents, quilt, ribbons, stamps, tornHero } from "./sections";

const RADIUS = 14;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const HADIYYA: TemplateDefinition = defineTheme({
  key: KEY,
  version: 1,
  name: L("هديّة", "Hadiyya"),
  description: L(
    "هدايا وشموع وخزف: الصفحة طرد بورق النجوم مفتوح على العلبة، وشريط ساتان عند كل عنوان، ومنتجات في علب بعضها فوق بعض.",
    "Gifts, candles and ceramics: the page is a parcel torn open on the box, a satin ribbon runs from every heading, and products are presents piled up with their paper open.",
  ),
  category: "handmade",
  style: ["bold", "playful"],
  sortOrder: 42,
  changelog: "Hadiyya v1.",
  palette: ["#b8a4f7", "#ffa9c9", "#b8260f", "#0f3b30"],
  colors: { primary: "#b8260f", secondary: "#e2dbfc", background: "#ecf8f1", foreground: "#0f3b30", muted: "#3f5c52", border: "#c5dccf", accent: "#ffa9c9" },
  fonts: { heading: "Marhey", body: "Rubik" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", labelHeader(), { tone: "paper", logo_place: "center", cats: "none", nav: "pages" }),
  footer: section("footer", parcelFooter(), { tone: "ink" }),
  home: [
    section("hero", tornHero(), { link: "/products" }),
    section("collections", paperRolls(), { link: "/products" }),
    section("products", presents(), { link: "/products" }),
    section("candles", litWindow(), { link: "/products" }),
    section("ceramics", stamps(), { link: "/products" }),
    section("knitting", quilt(), { link: "/products" }),
    section("ribbons", ribbons(), { link: "/products?sort=popularity" }),
    section("newsletter", letterNewsletter(), { form: "newsletter", layout: "photo", tone: "page", form_layout: "stacked" }),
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
