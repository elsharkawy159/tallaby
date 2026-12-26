/**
 * Sharbat (`sharbat`, «شربات», the sweet drink of happy news): oriental
 * sweets, a flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a Cairo sweet shop seen from above: round copper trays side by side
 * on marble, tiles of eight-pointed stars, a pair of brass scales.
 *
 * - Colour: emerald `#123d2f` (ink and bands), saffron `#f2a71b` (accent, under
 *   ink text), copper rose `#a43c1f` (primary), pale pistachio `#eef3e2` (page),
 *   honey milk `#fbe9c6` (shelf); copper and brass are mixed from these.
 * - Type: El Messiri bold over Noto Sans Arabic.
 * - Device: the eight-pointed star (khatam): tile, seal, frame and line pattern.
 * - Home: half a kunafa tray in a star rosette, categories as star-and-cross
 *   tiles, the trays (signature), brass scales, baklava pyramid, open boxes,
 *   newsletter with a star window.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { brassHeader, copperTrays, halfMoonHero, openBoxes, pyramid, scales, starFooter, starTiles, starWindow } from "./sections";

const RADIUS = 6;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const SHARBAT = defineTheme({
  key: KEY,
  version: 1,
  name: L("شربات", "Sharbat"),
  description: L(
    "حلويات شرقية: نصف صينية كنافة تملأ الشاشة، ومنتجات في صوانٍ نحاسية متجاورة، وأقسام داخل نجوم ثمانية، وميزان نحاسي.",
    "Middle Eastern sweets: half a kunafa tray fills the screen, products sit in copper trays side by side, categories live in eight-pointed star tiles, and brass scales weigh the rest.",
  ),
  category: "sweets",
  style: ["luxe", "classic"],
  sortOrder: 17,
  changelog: "Sharbat v1.",
  palette: ["#123d2f", "#f2a71b", "#a43c1f", "#eef3e2"],
  colors: { primary: "#a43c1f", secondary: "#fbe9c6", background: "#eef3e2", foreground: "#123d2f", muted: "#47594c", border: "#ccd8b6", accent: "#f2a71b" },
  fonts: { heading: "El Messiri", body: "Noto Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "brand" },
  card: "framed",
  header: section("header", brassHeader(), { tone: "ink", logo_place: "center", nav: "pages", cats: "none" }),
  footer: section("footer", starFooter(), { tone: "ink" }),
  home: [
    section("hero", halfMoonHero(), { link: "/products" }),
    section("collections", starTiles(), { link: "/products" }),
    section("products", copperTrays(), { link: "/products" }),
    section("scales", scales(), { link: "/products?sort=popularity" }),
    section("pyramid", pyramid(), { link: "/products" }),
    section("boxes", openBoxes(), { link: "/products" }),
    section("newsletter", starWindow(), { form: "newsletter", layout: "photo", form_layout: "stacked", tone: "page", media_side: "start" }),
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
