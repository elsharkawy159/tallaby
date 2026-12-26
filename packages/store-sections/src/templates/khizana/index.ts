/**
 * Khizana (`khizana`, «خِزانة», a wardrobe): women's fashion, a flagship theme
 * (ROADMAP F-179). Built, not released.
 *
 * Concept: an open wardrobe. The store's own clothes hang from a brass rail,
 * and everything else has its compartment.
 *
 * - Colour: sienna `#8f2d1f` (primary, the wardrobe's wood), chalk pink
 *   `#f8ece8` (page), powder `#efd6cf` (shelf), olive black `#1d1a14` (ink),
 *   butter `#f4d58a` (accent, under ink text); brass is butter mixed with ink.
 * - Type: Markazi Text, a bookish naskh at magazine-cover size, over Almarai.
 * - Device: the brass rail, the hanger, and the paper tag on a string.
 * - Home: dresses on the rail (hero), the wardrobe's compartments, new pieces
 *   in staggered columns, the outfit beside its mirror door (signature), bags
 *   on hooks over shoes on a shelf, two tall photos around embroidered
 *   pieces, a garment tag on silk (newsletter).
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { fabricPages, hookWall, mirrorOutfit, newPieces, railFooter, railHeader, railHero, tagNewsletter, wardrobe } from "./sections";

const RADIUS = 2;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const KHIZANA = defineTheme({
  key: KEY,
  version: 1,
  name: L("خِزانة", "Khizana"),
  description: L(
    "أزياء نسائية: فساتين متجرك معلّقة على قضيب نحاسي، وأقسام داخل خزانة مفتوحة، وإطلالة كاملة بجانب المرآة.",
    "Women's fashion: your own dresses hang from a brass rail, categories live inside an open wardrobe, and a full outfit stands by the mirror.",
  ),
  category: "fashion",
  style: ["luxe", "classic"],
  sortOrder: 30,
  changelog: "Khizana v1.",
  palette: ["#8f2d1f", "#efd6cf", "#f4d58a", "#1d1a14"],
  colors: { primary: "#8f2d1f", secondary: "#efd6cf", background: "#f8ece8", foreground: "#1d1a14", muted: "#5f5048", border: "#dfc3ba", accent: "#f4d58a" },
  fonts: { heading: "Markazi Text", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "3:4", fit: "cover", background: "#ffffff", padding: 0 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "side", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", railHeader(), { tone: "shelf", logo_place: "center", cats: "none" }),
  footer: section("footer", railFooter(), { tone: "ink" }),
  home: [
    section("hero", railHero(), { link: "/products" }),
    section("collections", wardrobe(), { link: "/products" }),
    section("products", newPieces(), { link: "/products" }),
    section("outfit", mirrorOutfit(), { link: "/products" }),
    section("wall", hookWall(), { link: "/products" }),
    section("fabric", fabricPages(), { link: "/products" }),
    section("newsletter", tagNewsletter(), { form: "newsletter", layout: "banner", form_layout: "stacked", tone: "page" }),
  ],
  pages,
  demo: DEMO,
  content: CONTENT,
  bind: {
    ...PAGE_BINDS,
    "hero.heading": "hero.title",
    "hero.line": "hero.line",
    "hero.button": "hero.cta",
    "collections.heading": "categories.title",
    "products.heading": "products.primary.title",
    ...OWN.bind,
  },
  primary: "newest",
});
