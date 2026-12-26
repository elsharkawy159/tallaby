/**
 * Mastara (`mastara`, «مسطرة», a ruler): a store theme for design templates
 * and assets, a Liquid theme on the kit (ROADMAP F-161). Built, not released:
 * its covers wait to be uploaded and its niche to be added.
 *
 * Concept: the design canvas itself. A dotted artboard with rulers, the
 * heading selected with its handles, and a section that draws each format in
 * its true proportion.
 *
 * - Colour: white canvas, selection violet `#4a2bd4`, lilac shelf `#eeebfc`,
 *   ink `#1a1530`, pink `#ffb3e0` (accent, always under ink text).
 * - Type: Alexandria over IBM Plex Sans Arabic. Corners 4px, a canvas object's.
 * - Home: canvas, uses as a bento, newest, sizes (signature), more, the file's
 *   points, a category row, steps, newsletter.
 */
import { L } from "../../designs/_kit";
import { digitalStoreParts, NEUTRAL } from "../_digital-store";
import { aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, productsBinds, stepsBinds } from "../kit/bind";
import { collectionGrid } from "../kit/sections/collection-grid";
import { features } from "../kit/sections/features";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { steps } from "../kit/sections/steps";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, OWN } from "./demo";
import { canvasHero } from "./sections/hero";
import { sizes } from "./sections/sizes";

const KEY = "mastara";
const RADIUS = 4;
const { section, pages, categoryRow, moreNew } = digitalStoreParts(KEY, RADIUS);

export const MASTARA = defineTheme({
  key: KEY,
  version: 1,
  name: L("مسطرة", "Mastara"),
  description: L(
    "متجر قوالب وتصاميم على شكل لوحة عمل المصمم: عنوان محدّد بمقابضه، ومقاسات مرسومة بنسبها الحقيقية، وشبكة للقوالب.",
    "A shop for templates and design files, drawn as a designer's canvas: a selected heading with its handles, formats in their true proportions, and a grid of templates.",
  ),
  category: "digital-products",
  style: ["bold", "minimal"],
  sortOrder: 1630,
  changelog: "Mastara v1.",
  palette: ["#4a2bd4", "#ffb3e0", "#eeebfc", "#ffffff"],
  colors: { primary: "#4a2bd4", secondary: "#eeebfc", background: "#ffffff", foreground: "#1a1530", muted: "#585272", border: "#d5cff0", accent: "#ffb3e0" },
  fonts: { heading: "Alexandria", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "cover", background: "#eeebfc", padding: 0 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { thumbs: "bottom", surface: "card", band: "shelf" },
  card: "icon",
  header: section("header", headerSection("minimal"), { show_account: false, show_language: false }),
  footer: section("footer", footerSection("brand"), { show_account: true }),
  home: [
    section("hero", canvasHero(), { link: "/products" }),
    section("collections", collectionGrid({ columns: 4 }), { link: "/products", layout: "bento", shape: "square", label: "on" }),
    section("products", productsGrid(), { card_style: "plain", photo_ratio: "square" }),
    section("sizes", sizes()),
    moreNew(),
    section("features", features(), { layout: "ruled", marker: "number", columns: 4 }),
    categoryRow(),
    section("steps", steps()),
    section("newsletter", newsletter(), { form: "newsletter", layout: "strip", tone: "page" }),
  ],
  pages,
  demo: DEMO,
  content: CONTENT,
  bind: {
    ...headerBinds(),
    "hero.heading": "hero.title",
    "hero.line": "hero.line",
    "hero.button": "hero.cta",
    ...collectionBinds(),
    ...productsBinds(),
    ...stepsBinds(),
    ...newsletterBinds(),
    ...footerBinds(),
    ...aboutBinds(),
    ...contactBinds(),
    ...faqBinds(),
    ...OWN.bind,
  },
  neutral: NEUTRAL,
  primary: "newest",
});
