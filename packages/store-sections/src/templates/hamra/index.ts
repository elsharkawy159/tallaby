/**
 * Hamra (`hamra`, «حُمرة», a lipstick red): makeup, a flagship theme (ROADMAP
 * F-179). Built, not released.
 *
 * Concept: a make-up artist's palette. A lipstick draws the page's first line
 * and the heading stands in the wet stroke; the products are the pans of an
 * open palette.
 *
 * - Colour: lipstick red `#ad102c` (primary), hot coral `#ff8f6b` (accent and
 *   hero, under ink text), nude `#f6d9cb` (page), rose `#f9c6c6` (shelf),
 *   lacquer plum `#2b0f16` (ink); pink, gold, mauve and sand powders are
 *   section settings.
 * - Type: Vazirmatn at 900, as solid as a lipstick bullet, over Almarai;
 *   Playfair Display at 900 heads the English store.
 * - Device: swatches: the glossy smear in many shades, pressed pans, drips.
 * - Home: the lipstick's stroke (hero), the open palette (signature),
 *   categories as smears, lipsticks as a fan of shade cards, an open compact,
 *   brushes on loose powder, dripping cards, newsletter among swatches.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { compactMirror, dripCards, dripFooter, loosePowder, openPalette, shadeFan, smearStrips, strokeHeader, strokeHero, swatchNewsletter } from "./sections";

const RADIUS = 18;
const { section, pages } = flagshipParts(KEY, RADIUS);

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("حُمرة", "Hamra"),
  description: L(
    "مكياج: أحمر شفاه يرسم العنوان بمسحة لامعة، ومنتجاتك في خانات علبة ألوان مفتوحة، وأقسام بلون كل مسحة.",
    "Makeup: a lipstick draws the heading in one glossy stroke, your products fill the pans of an open palette, and each category is a swatch.",
  ),
  category: "beauty",
  style: ["bold", "luxe"],
  sortOrder: 32,
  changelog: "Hamra v1.",
  palette: ["#ad102c", "#ff8f6b", "#f9c6c6", "#2b0f16"],
  colors: { primary: "#ad102c", secondary: "#f9c6c6", background: "#f6d9cb", foreground: "#2b0f16", muted: "#6b3640", border: "#e5b3a6", accent: "#ff8f6b" },
  fonts: { heading: "Vazirmatn", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "end", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", strokeHeader(), { tone: "shelf", logo_place: "center", cats: "none" }),
  footer: section("footer", dripFooter(), { tone: "brand" }),
  home: [
    section("hero", strokeHero(), { link: "/products" }),
    section("products", openPalette(), { link: "/products" }),
    section("collections", smearStrips()),
    section("fan", shadeFan(), { link: "/products" }),
    section("compact", compactMirror(), { link: "/products" }),
    section("brushes", loosePowder(), { link: "/products" }),
    section("drips", dripCards(), { link: "/products?sort=popularity" }),
    section("newsletter", swatchNewsletter(), { form: "newsletter", layout: "banner", form_layout: "stacked", tone: "page" }),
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

export const HAMRA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Playfair Display";
    return config;
  },
};
