/**
 * Ghafwa (`ghafwa`, «غفوة», a nap): things for newborns, a flagship theme
 * (ROADMAP F-179). Built, not released.
 *
 * Concept: the sky over a cot. A felt mobile turns in the night, categories
 * are clouds, and one long sky goes from morning to night with what each part
 * of the day needs under it.
 *
 * - Colour: night blue `#1c2b4a` (ink, hero, footer), dusk mauve `#6f4382`
 *   (primary), cloud blue `#cfe3f5` (shelf), near white `#f7fafc` (page),
 *   apricot moon `#f7b77e` (accent, under ink text); dawn, sage, lilac and
 *   honey wool are section settings.
 * - Type: Harmattan bold, round and quiet, very large over Readex Pro; Outfit
 *   heads the English store.
 * - Device: clouds, moon phases, threads from a wooden hoop, knitted wool.
 * - Home: the mobile (hero), a sky of category clouds, the day line
 *   (signature), tall cards on a sagging cord, a checklist marked with moon
 *   phases, a stroller on a hill, a bunny on a knitted blanket, newsletter
 *   on the nursery wall.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { bunnyBlanket, clothesCord, cloudHeader, cloudSky, dayLine, hillRoad, mobileHero, moonList, nightFooter, wallNewsletter } from "./sections";

const RADIUS = 32;
const { section, pages } = flagshipParts(KEY, RADIUS);

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("غفوة", "Ghafwa"),
  description: L(
    "مستلزمات المواليد: دوّارة معلّقة بقمر وملابس صغيرة، وأقسام على الغيوم، وسماء تمتد من الصباح إلى الليل بمنتجات كل وقت، وأرنب على بطانية محبوكة.",
    "Newborn essentials: a hanging mobile with a moon and tiny clothes, categories on clouds, one sky from morning to night with the products of each part of the day, and a bunny on a knitted blanket.",
  ),
  category: "kids",
  style: ["warm", "playful"],
  sortOrder: 36,
  changelog: "Ghafwa v1.",
  palette: ["#1c2b4a", "#cfe3f5", "#f7b77e", "#6f4382"],
  colors: { primary: "#6f4382", secondary: "#cfe3f5", background: "#f7fafc", foreground: "#1c2b4a", muted: "#4b5a78", border: "#c3d5e8", accent: "#f7b77e" },
  fonts: { heading: "Harmattan", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", cloudHeader(), { tone: "paper", shape: "float", logo_place: "start", cats: "none" }),
  footer: section("footer", nightFooter(), { tone: "ink" }),
  home: [
    section("hero", mobileHero(), { link: "/products" }),
    section("collections", cloudSky()),
    section("day", dayLine()),
    section("clothes", clothesCord(), { link: "/products" }),
    section("products", moonList(), { link: "/products" }),
    section("stroller", hillRoad(), { link: "/products" }),
    section("plush", bunnyBlanket(), { link: "/products" }),
    section("newsletter", wallNewsletter(), { form: "newsletter", layout: "photo", form_layout: "stacked", tone: "page", media_side: "end" }),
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

export const GHAFWA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Outfit";
    return config;
  },
};
