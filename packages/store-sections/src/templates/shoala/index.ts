/**
 * Shoala (`shoala`, «شعلة», a flame): restaurants and fast food, a flagship
 * theme (ROADMAP F-179). Built, not released.
 *
 * Concept: the street-food counter. The dish is the hero, cut out and larger
 * than its frame; the menu is a real board with a dotted line to each price.
 *
 * - Colour: tomato `#c42113` (primary), soot `#2a0f0a` (ink and the board),
 *   fries cream `#fff3dc` (page), toast `#ffe6bd` (shelf), mustard `#ffb71b`
 *   (accent, always under soot text).
 * - Type: Lalezar, a sign painter's Arabic, over Almarai.
 * - Device: the paper-liner checkerboard between bands.
 * - Home: poster hero, plates, dish and shelf, menu board (signature), turning
 *   pizza, order cards, newsletter.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { dishShelf, menuBoard, orderCards, plates, posterHero, turningDish } from "./sections";

const RADIUS = 24;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const SHOALA = defineTheme({
  key: KEY,
  version: 1,
  name: L("شعلة", "Shoala"),
  description: L("مطعم وأكلات سريعة: طبق كبير يخرج من الصورة، ولوحة قائمة بالأسعار، وحواف بمربعات الورق.", "Restaurants and fast food: a dish that bursts out of its frame, a menu board with prices, and checkerboard paper edges."),
  category: "food",
  style: ["bold", "playful"],
  sortOrder: 10,
  changelog: "Shoala v1.",
  palette: ["#c42113", "#ffb71b", "#fff3dc", "#2a0f0a"],
  colors: { primary: "#c42113", secondary: "#ffe6bd", background: "#fff3dc", foreground: "#2a0f0a", muted: "#6e4a3a", border: "#eccf9f", accent: "#ffb71b" },
  fonts: { heading: "Lalezar", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 6 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", headerBand(), { tone: "brand", announce: "moving", cats: "none" }),
  footer: section("footer", footerBand(), { tone: "ink", edge: "checker" }),
  home: [
    section("hero", posterHero(), { link: "/products" }),
    section("collections", plates()),
    section("shelf", dishShelf(), { link: "/products" }),
    section("products", menuBoard(), { link: "/products" }),
    section("turning", turningDish(), { link: "/products" }),
    section("cards", orderCards(), { link: "/products?sort=popularity" }),
    section("newsletter", newsletter(), { form: "newsletter", layout: "big", tone: "brand" }),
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
