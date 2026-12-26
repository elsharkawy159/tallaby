/**
 * Nakhla (`nakhla`, «نخلة», a palm tree): dates, nuts and dried fruit, a
 * flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a dates and nuts market on a clear desert morning. Everything is
 * open: sacks, crates and bins filled to the edge, each with a painted sign
 * stuck in it.
 *
 * - Colour: morning sky `#62bdeb` (accent, under ink text), sand `#f7e6c1`
 *   (page), sackcloth `#e6c588` (shelf), palm green `#22582a` (primary), date
 *   brown `#2b160d` (ink); apricot, palm straw and a redder date brown are
 *   section settings.
 * - Type: Noto Sans Arabic at 900, as wide and plain as a painted signboard, over
 *   Mada; the same black weight draws the English and the prices.
 * - Device: sackcloth and plaited palm leaf, the frond, and wooden signs.
 * - Home: a basket on the dunes under the heading, categories in open sacks,
 *   the wall of bins (signature), packets under a scoop, crates on the sand,
 *   a palm mat of dried fruit, ribboned boxes, newsletter on a board.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { binWall, crateRow, hemFooter, marketBoard, morningHero, openSacks, palmMat, ribbonBoxes, scoopPackets, skyHeader } from "./sections";

const RADIUS = 8;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const NAKHLA: TemplateDefinition = defineTheme({
  key: KEY,
  version: 1,
  name: L("نخلة", "Nakhla"),
  description: L(
    "تمور ومكسرات وفواكه مجففة: سلة على رمال تحت سماء صافية، وأقسامك أكياس مفتوحة، ومنتجاتك صناديق مملوءة بلافتات خشبية.",
    "Dates, nuts and dried fruit: a basket on the dunes under a clear sky, your categories in open sacks, and your products in filled bins with wooden signs.",
  ),
  category: "sweets",
  style: ["warm", "bold"],
  sortOrder: 18,
  changelog: "Nakhla v1.",
  palette: ["#62bdeb", "#f7e6c1", "#22582a", "#ff9f3a"],
  colors: { primary: "#22582a", secondary: "#e6c588", background: "#f7e6c1", foreground: "#2b160d", muted: "#5d4029", border: "#d9bd88", accent: "#62bdeb" },
  fonts: { heading: "Noto Sans Arabic", body: "Mada" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 6 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", skyHeader(), { tone: "paper", logo_place: "start", nav: "categories", cats: "none" }),
  footer: section("footer", hemFooter(), { tone: "brand" }),
  home: [
    section("hero", morningHero(), { link: "/products" }),
    section("collections", openSacks()),
    section("products", binWall(), { link: "/products" }),
    section("packets", scoopPackets(), { link: "/products" }),
    section("crates", crateRow(), { link: "/products" }),
    section("mat", palmMat(), { link: "/products" }),
    section("boxes", ribbonBoxes(), { link: "/products" }),
    section("newsletter", marketBoard(), { form: "newsletter", layout: "banner", form_layout: "stacked", tone: "page" }),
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
