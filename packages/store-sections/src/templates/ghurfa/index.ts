/**
 * Ghurfa (`ghurfa`, «غُرفة», a room): furniture, lighting and decor, a
 * flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a painted room. Furniture stands on the floor, lamps hang from the
 * ceiling, pictures hang on the wall, and one floor plan leads to every room.
 *
 * - Colour: olive moss `#3f4a1e` (primary, and the painted dado), sage wall
 *   `#c5cda9` (shelf), clay grey-green `#e3e6dc` (page), green-black `#1b2119`
 *   (ink), ochre `#e2a83c` (accent, under ink text); clay, sky, plaster and
 *   the oak floor are section settings.
 * - Type: IBM Plex Sans Arabic bold, drawn like lettering on a wall, over
 *   Almarai; Outfit heads the English store.
 * - Device: the room itself: two-tone wall, skirting board, oak floor, light
 *   from a window; and the plan's door arc.
 * - Home: an armchair in front of the painted heading, the floor plan
 *   (signature), one line-up from wardrobe to stool, a lounge with tags on
 *   strings, products in painted corners, lamps from the ceiling, a wall of
 *   frames, newsletter in a room with its door open.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { ceilingLamps, floorPlan, lineUp, loungeTags, paintedCorners, paintedWall, roomNewsletter, skirtingFooter, wallHeader, wallOfFrames } from "./sections";

const RADIUS = 4;
const { section, pages } = flagshipParts(KEY, RADIUS);

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("غُرفة", "Ghurfa"),
  description: L(
    "أثاث وديكور: كرسي كبير أمام جدار مطلي، وأقسامك غرف في مخطط بيت، وإضاءة تتدلى من السقف ولوحات على الجدار.",
    "Furniture and home: a large armchair before a painted wall, your categories as rooms on a floor plan, lamps from the ceiling and frames on the wall.",
  ),
  category: "home",
  style: ["warm", "luxe"],
  sortOrder: 33,
  changelog: "Ghurfa v1.",
  palette: ["#3f4a1e", "#c5cda9", "#e2a83c", "#de9d7a"],
  colors: { primary: "#3f4a1e", secondary: "#c5cda9", background: "#e3e6dc", foreground: "#1b2119", muted: "#474f3f", border: "#b9c0a6", accent: "#e2a83c" },
  fonts: { heading: "IBM Plex Sans Arabic", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", wallHeader(), { tone: "shelf", cats: "none" }),
  footer: section("footer", skirtingFooter(), { tone: "ink" }),
  home: [
    section("hero", paintedWall(), { link: "/products" }),
    section("collections", floorPlan(), { link: "/products" }),
    section("products", lineUp(), { link: "/products" }),
    section("lounge", loungeTags(), { link: "/products" }),
    section("corners", paintedCorners(), { link: "/products?sort=popularity" }),
    section("lamps", ceilingLamps(), { link: "/products" }),
    section("frames", wallOfFrames(), { link: "/products" }),
    section("newsletter", roomNewsletter(), { form: "newsletter", layout: "banner", form_layout: "stacked", tone: "page" }),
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

export const GHURFA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Outfit";
    return config;
  },
};
