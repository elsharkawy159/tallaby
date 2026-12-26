/**
 * Mukhayyam (`mukhayyam`, «مخيّم», a camp): tents, camping and outdoor gear, a
 * flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a desert camp from dusk to night. A lit tent stands between flat
 * dunes that part with the scroll, and a contour map leads from it.
 *
 * - Colour: burnt orange `#98390f` (primary), indigo night `#1f1747` (ink),
 *   fire yellow `#ffc52e` (accent, under ink text), pale dawn `#fae3da`
 *   (page), dusty pink `#fbd5cd` (shelf); lilac sky, rose and sand dunes
 *   (constants and section settings).
 * - Type: Kufam at 800, square and sturdy like letters on a trail sign, over
 *   IBM Plex Sans Arabic.
 * - Device: contour lines, dune silhouettes between bands, map pins.
 * - Home: tent between four dunes, categories as sewn patches on canvas, the
 *   trail map with pins (signature), a lantern whose rings of light hold
 *   products, the kit laid out on a mat, cooking gear on dunes, bags on the
 *   folds of a paper map, newsletter over a camp fire.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { APART, campNewsletter, duneFooter, duneHero, duneShelf, duskHeader, kitMat, lanternLight, mapFolds, patches, trailMap } from "./sections";

const RADIUS = 16;
const { section, pages } = flagshipParts(KEY, RADIUS, APART);

export const MUKHAYYAM = defineTheme({
  key: KEY,
  version: 1,
  name: L("مخيّم", "Mukhayyam"),
  description: L(
    "معدات تخييم ورحلات: خيمة مضاءة بين كثبان تتحرك مع التمرير، وخريطة مسار تحمل المنتجات، وفانوس يضيء ما حوله.",
    "Camping and outdoor gear: a lit tent between dunes that move with the scroll, a trail map of products, and a lantern that lights the ones around it.",
  ),
  category: "sports",
  style: ["bold", "playful"],
  sortOrder: 43,
  changelog: "Mukhayyam v1.",
  palette: ["#98390f", "#ffc52e", "#b394d6", "#1f1747"],
  colors: { primary: "#98390f", secondary: "#fbd5cd", background: "#fae3da", foreground: "#1f1747", muted: "#574a72", border: "#e5b9b1", accent: "#ffc52e" },
  fonts: { heading: "Kufam", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", duskHeader(), { tone: "shelf", logo_place: "center", cats: "none", nav: "pages" }),
  footer: section("footer", duneFooter(), { tone: "ink" }),
  home: [
    section("hero", duneHero(), { link: "/products" }),
    section("collections", patches()),
    section("products", trailMap(), { link: "/products" }),
    section("lantern", lanternLight(), { link: "/products" }),
    section("mat", kitMat(), { link: "/products" }),
    section("hills", duneShelf(), { link: "/products" }),
    section("folds", mapFolds(), { link: "/products" }),
    section("newsletter", campNewsletter(), { form: "newsletter", layout: "banner", tone: "page", form_layout: "stacked" }),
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
