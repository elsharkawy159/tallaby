/**
 * Jadila (`jadila`, «جديلة», a braid): hair care, a flagship theme (ROADMAP
 * F-179). Built, not released.
 *
 * Concept: a herbal hair-oil workshop where one long braid runs through the
 * page: it swirls behind the bottle, loops round the categories, ties the
 * products in and hangs under the comb.
 *
 * - Colour: fresh rosemary `#b3d79a` (hero, a section setting) and its pale
 *   leaf `#d5e8c2` (shelf), aubergine brown `#5e1c3d` (primary) and `#2e0f20`
 *   (ink), honey `#ffb93b` (accent, under ink text), honey milk `#fdf0cf`
 *   (page); rosemary's lilac flower is a section setting.
 * - Type: Lateef at 800, a flowing hand with long swinging strokes, very large
 *   over Vazirmatn; El Messiri heads the English store.
 * - Device: the strand: a lock drawn with parallel lines. Three plait into a
 *   real over-and-under braid (`plait()` computes it).
 * - Home: the bottle inside the braid's swirl, categories in the loops of one
 *   cursive strand, products tied along a braid down the page (signature),
 *   oils in falling drops, a wash list beside the bath, masks as jars, a comb
 *   as wide as the page, newsletter on the workshop's table.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { braidOfProducts, giantComb, jarShelf, looseEndFooter, oilDrops, strandHeader, strandLoops, swirlHero, tableNewsletter, washList } from "./sections";

const RADIUS = 28;
const { section, pages } = flagshipParts(KEY, RADIUS);

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("جديلة", "Jadila"),
  description: L(
    "عناية بالشعر: ضفيرة واحدة تمر بالصفحة كلها، تلتف خلف زجاجة الزيت وتربط المنتجات على جانبيها.",
    "Hair care: one braid runs through the whole page, swirls behind the oil bottle and ties the products in on both sides.",
  ),
  category: "beauty",
  style: ["bold", "warm"],
  sortOrder: 46,
  changelog: "Jadila v1.",
  palette: ["#b3d79a", "#5e1c3d", "#ffb93b", "#fdf0cf"],
  colors: { primary: "#5e1c3d", secondary: "#d5e8c2", background: "#fdf0cf", foreground: "#2e0f20", muted: "#644656", border: "#e3d2a6", accent: "#ffb93b" },
  fonts: { heading: "Lateef", body: "Vazirmatn" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", strandHeader(), { tone: "shelf", logo_place: "center", cats: "none", nav: "pages" }),
  footer: section("footer", looseEndFooter(), { tone: "brand" }),
  home: [
    section("hero", swirlHero(), { link: "/products" }),
    section("collections", strandLoops()),
    section("products", braidOfProducts(), { link: "/products" }),
    section("oils", oilDrops(), { link: "/products" }),
    section("wash", washList(), { link: "/products" }),
    section("jars", jarShelf(), { link: "/products" }),
    section("comb", giantComb(), { link: "/products" }),
    section("newsletter", tableNewsletter(), { form: "newsletter", layout: "banner", tone: "page", form_layout: "stacked" }),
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

export const JADILA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "El Messiri";
    return config;
  },
};
