/**
 * Sikka (`sikka`, «سكة», a road): car accessories and car care, a flagship
 * theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a drive at the blue hour, seen through the windscreen. The car
 * lights the heading, and the page itself is the road.
 *
 * - Colour: asphalt blue-black `#141a24` (ink), headlight amber `#ffc23d`
 *   (accent, under ink text), tail-light red `#b3141d` (primary), road-line
 *   grey `#e9ebee` (page), fog `#cdd6e2` (shelf); the blue-hour sky is a
 *   section setting.
 * - Type: Alexandria, wide as road lettering, over IBM Plex Sans Arabic.
 * - Device: the lane dash, and the bolted number plate for names and prices.
 * - Home: headlights hero with products pinned to the car, gantry signs, the
 *   winding road (signature), windscreen, inside and outside, warning
 *   triangle, car park, newsletter on a plate.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { carPark, gantry, headlightsHero, plateFooter, plateHeader, plateNewsletter, theRoad, twoSides, warningTriangle, windscreen } from "./sections";

const RADIUS = 12;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const SIKKA = defineTheme({
  key: KEY,
  version: 1,
  name: L("سكة", "Sikka"),
  description: L(
    "ملحقات السيارة والعناية بها: سيارة تضيء العنوان بمصابيحها، وطريق متعرّج تقف المنتجات على جانبيه، وموقف للأكثر طلبًا.",
    "Car accessories and car care: a car that lights the heading, a winding road with products on both sides, and a car park of best sellers.",
  ),
  category: "auto",
  style: ["bold", "minimal"],
  sortOrder: 21,
  changelog: "Sikka v1.",
  palette: ["#141a24", "#ffc23d", "#8fb1d6", "#b3141d"],
  colors: { primary: "#b3141d", secondary: "#cdd6e2", background: "#e9ebee", foreground: "#141a24", muted: "#465163", border: "#b7c2d1", accent: "#ffc23d" },
  fonts: { heading: "Alexandria", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "end", thumbs: "side", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", plateHeader(), { tone: "ink", logo_place: "center", cats: "none" }),
  footer: section("footer", plateFooter(), { tone: "ink" }),
  home: [
    section("hero", headlightsHero(), { link: "/products" }),
    section("collections", gantry()),
    section("products", theRoad(), { link: "/products" }),
    section("windscreen", windscreen(), { link: "/products" }),
    section("sides", twoSides()),
    section("emergency", warningTriangle(), { link: "/products" }),
    section("parking", carPark(), { link: "/products?sort=popularity" }),
    section("newsletter", plateNewsletter(), { form: "newsletter", layout: "banner", form_layout: "stacked", tone: "page" }),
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
