/**
 * Halaba (`halaba`, «حلبة», an arena): football, gym and running gear, a
 * flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: an arena, and every band is another playing surface seen from
 * above or from the bench.
 *
 * - Colour: mown grass `#26803d`, hard-court blue `#1d5b9b` and dressing-room
 *   wood `#c98a4b` (section settings), track clay `#a83a25` (primary), night
 *   ink `#10201a`, light grass `#d3e8cb` (shelf), chalk `#eef3ee` (page),
 *   scoreboard lamp `#ffbe3d` (accent, under ink text).
 * - Type: Noto Kufi Arabic at 900, squared like stadium lettering, over
 *   Rubik; Inter at 900 heads the English store. Prices are stretched tall
 *   like shirt numbers.
 * - Device: field lines (halfway line, centre circle, boxes, lanes, a net).
 * - Home: the centre spot from above (hero), categories on a split-flap
 *   scoreboard, a 1-2-3-1 of shirts whose number is the price (signature),
 *   shoes at the staggered start of a track, kit in the dressing room,
 *   weights in the boxes of a blue court, best sellers as magnets on the
 *   coach's board, newsletter on the referee's card; the footer is the goal end.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { coachBoard, dressingRoom, flapBoard, goalFooter, hardCourt, lineUp, pitchHero, refereeCard, touchlineHeader, trackLanes } from "./sections";

const RADIUS = 4;
const { section, pages } = flagshipParts(KEY, RADIUS);

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("حلبة", "Halaba"),
  description: L(
    "مستلزمات رياضية: ملعب من أعلى وكرة على نقطة المنتصف، ومنتجاتك تشكيلة قمصان أرقامها الأسعار، وأحذية على مضمار، وأوزان على ملعب أزرق.",
    "Sports gear: a pitch from above with the ball on the centre spot, your products lined up as shirts numbered with their prices, shoes on a track and weights on a blue court.",
  ),
  category: "sports",
  style: ["bold", "playful"],
  sortOrder: 37,
  changelog: "Halaba v1.",
  palette: ["#26803d", "#a83a25", "#1d5b9b", "#ffbe3d"],
  colors: { primary: "#a83a25", secondary: "#d3e8cb", background: "#eef3ee", foreground: "#10201a", muted: "#43554b", border: "#c3d1c6", accent: "#ffbe3d" },
  fonts: { heading: "Noto Kufi Arabic", body: "Rubik" },
  radius: RADIUS,
  containerMaxWidth: 1480,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", touchlineHeader(), { tone: "paper", logo_place: "start", announce: "moving", nav: "categories", cats: "none" }),
  footer: section("footer", goalFooter(), { tone: "ink" }),
  home: [
    section("hero", pitchHero(), { link: "/products" }),
    section("collections", flapBoard()),
    section("products", lineUp(), { link: "/products" }),
    section("track", trackLanes(), { link: "/products" }),
    section("kit", dressingRoom(), { link: "/products" }),
    section("court", hardCourt(), { link: "/products" }),
    section("board", coachBoard(), { link: "/products" }),
    section("newsletter", refereeCard(), { form: "newsletter", layout: "banner", form_layout: "stacked", tone: "page" }),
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

export const HALABA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Inter";
    return config;
  },
};
