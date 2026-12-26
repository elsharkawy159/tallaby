/**
 * Zirr (`zirr`, «زِرّ», a button): menswear, a flagship theme (ROADMAP F-179).
 * Built, not released.
 *
 * Concept: a tailor's cutting table. One shirt is as wide as the page, its
 * placket is the axis of the heading and its last button opens the shop.
 *
 * - Colour: shirt blue `#b7ceee` (shelf and hero), navy ink `#16233b` (text
 *   and bands), tobacco hide `#74400f` (primary), tape yellow `#f2cf4a`
 *   (accent, under ink text), cool chalk `#eef0ee` (page); pattern paper and
 *   the green cutting mat are section settings.
 * - Type: Tajawal bold, plain and sharp, over Almarai; Manrope at 800 heads
 *   the English store.
 * - Device: the button sewn on with a cross of thread, which is also the plus
 *   of every add button; dashed seams; the tape measure.
 * - Home: the shirt (hero), categories as pinked cloth samples, the folded
 *   pile cut from the products' own photos (signature), an outfit on pattern
 *   paper, stitched cards on the cutting mat, trousers under rolled denim,
 *   shoes on the tape over leather goods as buttons, newsletter on a woven
 *   label; the footer is a strip of hide.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { denimRolls, foldedPile, hideFooter, laidOutfit, matCards, placketHero, swatchBook, tapeHeader, tapeRail, wovenNewsletter } from "./sections";

const RADIUS = 6;
const { section, pages } = flagshipParts(KEY, RADIUS);

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("زِرّ", "Zirr"),
  description: L(
    "ملابس رجالية: قميص بعرض الصفحة وأزراره في المنتصف، ومنتجاتك كومة مطوية، وطقم كامل على ورق الباترون.",
    "Menswear: a shirt as wide as the page with its buttons down the middle, your products as a folded pile, and a full outfit on pattern paper.",
  ),
  category: "fashion",
  style: ["bold", "warm"],
  sortOrder: 38,
  changelog: "Zirr v1.",
  palette: ["#74400f", "#b7ceee", "#f2cf4a", "#16233b"],
  colors: { primary: "#74400f", secondary: "#b7ceee", background: "#eef0ee", foreground: "#16233b", muted: "#43506a", border: "#c3cbd6", accent: "#f2cf4a" },
  fonts: { heading: "Tajawal", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 6 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", tapeHeader(), { tone: "paper", logo_place: "start", announce: "moving", nav: "categories", cats: "none" }),
  footer: section("footer", hideFooter(), { tone: "brand" }),
  home: [
    section("hero", placketHero(), { link: "/products" }),
    section("collections", swatchBook()),
    section("products", foldedPile(), { link: "/products" }),
    section("outfit", laidOutfit(), { link: "/products" }),
    section("mat", matCards(), { link: "/products" }),
    section("denim", denimRolls(), { link: "/products" }),
    section("tape", tapeRail(), { link: "/products" }),
    section("newsletter", wovenNewsletter(), { form: "newsletter", layout: "banner", form_layout: "stacked", tone: "page" }),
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

export const ZIRR: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Manrope";
    return config;
  },
};
