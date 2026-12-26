/**
 * Khallat (`khallat`, «خلّاط», a mixer): kitchen and home appliances, a
 * flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a 1950s enamel kitchen seen straight on. A mint mixer stands on the
 * counter in front of a giant speed dial, and its cord runs down the whole
 * page until it is plugged in at the newsletter.
 *
 * - Colour: butter wall `#ffd97d` (accent, under ink text), the mixer's mint
 *   `#bfe3c6` (shelf), enamel tomato `#b32a24` (primary), espresso green
 *   `#1b2b20` (ink), mint cream `#f4f8e6` (page); coral is a section setting.
 * - Type: Baloo Bhaijaan 2 at 800 with an offset shadow, like the badge on an
 *   old fridge, over Readex Pro.
 * - Device: the round dial with ticks (buttons, prices, product frames) and
 *   the braided cord; ribbed chrome trims every edge.
 * - Home: dial hero, categories as recipe cards in their tin, the counter with
 *   a cupboard per product (signature), slices popping out of a toaster, a
 *   control panel of dials, coffee in mugs, an ironing board, the plug.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { coffeeMugs, controlPanel, counter, dialHero, enamelHeader, fridgeFooter, ironingBoard, plugNewsletter, recipeTin, toaster } from "./sections";

const RADIUS = 20;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const KHALLAT: TemplateDefinition = defineTheme({
  key: KEY,
  version: 1,
  name: L("خلّاط", "Khallat"),
  description: L(
    "أجهزة المطبخ والبيت: عجّان أمام مفتاح سرعات عملاق، وسلك يمتد في الصفحة كلها، وسطح مطبخ تحته خزانة لكل منتج.",
    "Kitchen and home appliances: a mixer in front of a giant speed dial, a cord that runs down the whole page, and a counter with a cupboard under every product.",
  ),
  category: "kitchen",
  style: ["bold", "playful"],
  sortOrder: 41,
  changelog: "Khallat v1.",
  palette: ["#ffd97d", "#bfe3c6", "#b32a24", "#1b2b20"],
  colors: { primary: "#b32a24", secondary: "#bfe3c6", background: "#f4f8e6", foreground: "#1b2b20", muted: "#465a4c", border: "#cbdcbd", accent: "#ffd97d" },
  fonts: { heading: "Baloo Bhaijaan 2", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", enamelHeader(), { tone: "shelf", shape: "float", logo_place: "start", cats: "none", nav: "categories" }),
  footer: section("footer", fridgeFooter(), { tone: "brand" }),
  home: [
    section("hero", dialHero(), { link: "/products" }),
    section("collections", recipeTin(), { link: "/products" }),
    section("products", counter(), { link: "/products" }),
    section("toaster", toaster(), { link: "/products" }),
    section("dials", controlPanel(), { link: "/products?sort=popularity" }),
    section("coffee", coffeeMugs(), { link: "/products" }),
    section("ironing", ironingBoard(), { link: "/products" }),
    section("newsletter", plugNewsletter(), { form: "newsletter", layout: "banner", tone: "page", form_layout: "stacked" }),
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
