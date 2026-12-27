/**
 * Dabdoub (`dabdoub`, «دبدوب», a teddy bear): kids' wear, a flagship theme
 * (ROADMAP F-179). Built, not released.
 *
 * Concept: a sheet of paper dolls: a teddy bear lies in the middle and its
 * clothes lie round it, ready to be cut out and tried on.
 *
 * - Colour: lagoon `#b3ebe1` (shelf) with a stronger `#3fcfc0` in the hero (a
 *   section setting), paper `#fbf8ef` (page), grape `#6a2c91` (primary), ink
 *   `#1f1438`, melon `#ff9a5a` (accent, under ink text only).
 * - Type: Lemonada bold, round as a felt-tip, over Rubik.
 * - Device: white paper tabs on every garment, and the dashed cutting line
 *   with its scissors, also round the buttons.
 * - Home: the bear among its clothes; the dressing game (signature: two rails
 *   that snap to one column under the bear's face); categories as a folded
 *   chain of paper bears; new arrivals on one perforated sheet; the bear in its
 *   raincoat beside a list; stickers on their backing strip; the form in the
 *   bear's room; the footer hangs from a second paper chain.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { bearChain, chainFooter, dollSheet, dressingGame, perforatedSheet, rainList, roomNewsletter, stickerStrip, tabHeader } from "./sections";

const RADIUS = 14;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const DABDOUB: TemplateDefinition = defineTheme({
  key: KEY,
  version: 1,
  name: L("دبدوب", "Dabdoub"),
  description: L(
    "ملابس أطفال: دب محشو وسط ورقة ملابس للقص، وصفان يركّب منهما الزائر طقمًا من القطعة العلوية والبنطلون.",
    "Kids' clothes: a teddy bear in the middle of a sheet of cut-out clothes, and two rows where shoppers match a top with trousers.",
  ),
  category: "fashion",
  style: ["playful", "bold"],
  sortOrder: 50,
  changelog: "Dabdoub v1.",
  palette: ["#6a2c91", "#3fcfc0", "#ff9a5a", "#fbf8ef"],
  colors: { primary: "#6a2c91", secondary: "#b3ebe1", background: "#fbf8ef", foreground: "#1f1438", muted: "#54496e", border: "#cfe3d8", accent: "#ff9a5a" },
  fonts: { heading: "Lemonada", body: "Rubik" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "brand" },
  card: "framed",
  header: section("header", tabHeader(), { tone: "paper", logo_place: "center", cats: "none", nav: "pages" }),
  footer: section("footer", chainFooter(), { tone: "brand" }),
  home: [
    section("hero", dollSheet(), { link: "/products" }),
    section("outfit", dressingGame(), { link: "/products" }),
    section("collections", bearChain(), { link: "/products" }),
    section("products", perforatedSheet(), { link: "/products" }),
    section("outerwear", rainList(), { link: "/products" }),
    section("stickers", stickerStrip(), { link: "/products" }),
    section("newsletter", roomNewsletter(), { form: "newsletter", layout: "banner", tone: "page", form_layout: "stacked" }),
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
