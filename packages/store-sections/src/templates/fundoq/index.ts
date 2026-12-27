/**
 * Fundoq (`fundoq`, «فندق», a hotel): restaurant, café and hotel supplies and
 * packaging, a flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a 1960s hotel seen straight on, everything on its axis, from the
 * lobby's carpet runner to the reception desk.
 *
 * - Colour: wine `#7d1836` (primary: carpet, enamel, desk), periwinkle
 *   `#c5c9f5` (shelf: the walls) and its pale `#eeedfb` (page), brass
 *   `#f0c35a` (accent, under ink text), aubergine `#22122c` (ink); the rack's
 *   teak and the cardboard are section settings.
 * - Type: Markazi Text bold, a bookish naskh at the size of a wall sign, over
 *   Readex Pro; Playfair Display heads the English store.
 * - Device: the room key with its tasselled fob (the fob is the price, the
 *   key adds to the cart) and the corridor carpet's ringed discs.
 * - Home: a loaded trolley on the runner between the heading's two halves,
 *   categories on a lift panel, the key rack (signature), a buffet whose dome
 *   lifts off, a laid table from above, a stack of cartons, door hangers, the
 *   form at the reception desk; the footer is the carpet.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { buffet, carpetFooter, cartonStack, deskNewsletter, doorHangers, keyRack, laidTable, liftPanel, lobbyHero, pelmetHeader } from "./sections";

const RADIUS = 6;
const { section, pages } = flagshipParts(KEY, RADIUS);

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("فندق", "Fundoq"),
  description: L(
    "مستلزمات مطاعم وفنادق: عربة أمتعة محمّلة على سجادة البهو، والمنتجات في رف خشبي للمفاتيح والسعر على ميدالية كل مفتاح.",
    "Restaurant and hotel supplies: a loaded luggage trolley on the lobby carpet, and products in a wooden key rack with the price on each key's fob.",
  ),
  category: "business",
  style: ["classic", "luxe"],
  sortOrder: 49,
  changelog: "Fundoq v1.",
  palette: ["#7d1836", "#c5c9f5", "#f0c35a", "#22122c"],
  colors: { primary: "#7d1836", secondary: "#c5c9f5", background: "#eeedfb", foreground: "#22122c", muted: "#52466b", border: "#b3b7e6", accent: "#f0c35a" },
  fonts: { heading: "Markazi Text", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "brand" },
  card: "framed",
  header: section("header", pelmetHeader(), { tone: "brand", logo_place: "center", cats: "none", nav: "pages" }),
  footer: section("footer", carpetFooter(), { tone: "ink" }),
  home: [
    section("hero", lobbyHero(), { link: "/products" }),
    section("collections", liftPanel(), { link: "/products" }),
    section("products", keyRack(), { link: "/products" }),
    section("kitchen", buffet(), { link: "/products" }),
    section("table", laidTable(), { link: "/products" }),
    section("packaging", cartonStack(), { link: "/products" }),
    section("linen", doorHangers(), { link: "/products" }),
    section("newsletter", deskNewsletter(), { form: "newsletter", layout: "banner", tone: "page", form_layout: "stacked" }),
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

/** Markazi Text has no Latin worth a headline: Playfair Display heads the English store. */
export const FUNDOQ: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Playfair Display";
    return config;
  },
};
