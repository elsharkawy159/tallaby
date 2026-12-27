/**
 * Mashrabiya (`mashrabiya`, «مشربية», a carved lattice window): abayas, modest
 * clothes and scarves, a flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a quiet room behind a lattice window in the late afternoon. One
 * shutter is open, and the lattice throws its shadow on the walls, the words
 * and the clothes.
 *
 * - Colour: lime wash `#f4ede2` (page), its shade `#dccdb9` (shelf), walnut
 *   `#55302b` (primary, and all the wood), ink `#241512`, late light `#f7c79a`
 *   (accent, under ink text). The clothes bring every other colour.
 * - Type: Noto Naskh Arabic bold, a bookish naskh, over Mada; Cormorant
 *   Garamond heads the English store.
 * - Device: the lattice itself, turned beads on spindles in two patterns, and
 *   the slanted panes of light it lets through.
 * - Home: the open shutter with the abaya in it, the shades (signature: every
 *   product a hanging cloth cut from its own photo, drawn aside to show it),
 *   categories in keel arches, two pieces beside the sunlit wall, new pieces
 *   behind blinds lifted to different heights, an outfit in the panes of light
 *   on a dark wall, the form in an arch among hanging scarves.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { archNewsletter, arcade, beamHeader, friezeFooter, liftedBlinds, openShutter, panesOfLight, shades, sunlitWall } from "./sections";

const RADIUS = 3;
/** The inner pages open on the calm shade, not on the late light. */
const { section, pages } = flagshipParts(KEY, RADIUS, "--sf-sun: var(--sf-shelf);");

const base = defineTheme({
  key: KEY,
  version: 1,
  name: L("مشربية", "Mashrabiya"),
  description: L(
    "عبايات وملابس محتشمة وأوشحة: عباية في نافذة خشبية مفتوحة، وأوشحة معلّقة ينفتح كل منها على صورته وسعره.",
    "Abayas, modest clothes and scarves: an abaya in an open wooden window, and hanging scarves that each open on their photo and price.",
  ),
  category: "fashion",
  style: ["classic", "luxe"],
  sortOrder: 51,
  changelog: "Mashrabiya v1.",
  palette: ["#55302b", "#dccdb9", "#f7c79a", "#241512"],
  colors: { primary: "#55302b", secondary: "#dccdb9", background: "#f4ede2", foreground: "#241512", muted: "#5d4a42", border: "#cbb99f", accent: "#f7c79a" },
  fonts: { heading: "Noto Naskh Arabic", body: "Mada" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "4:5", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "brand" },
  card: "framed",
  header: section("header", beamHeader(), { tone: "paper", logo_place: "center", cats: "none", nav: "pages" }),
  footer: section("footer", friezeFooter(), { tone: "ink" }),
  home: [
    section("hero", openShutter(), { link: "/products" }),
    section("shades", shades(), { link: "/products" }),
    section("collections", arcade()),
    section("light", sunlitWall(), { link: "/products" }),
    section("products", liftedBlinds(), { link: "/products" }),
    section("outfit", panesOfLight(), { link: "/products" }),
    section("newsletter", archNewsletter(), { form: "newsletter", layout: "banner", tone: "page", form_layout: "stacked" }),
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

/** Noto Naskh Arabic has no Latin worth a headline: Cormorant Garamond heads the English store. */
export const MASHRABIYA: TemplateDefinition = {
  ...base,
  config() {
    const config = base.config();
    config.designSystem.typography.headingFontEn = "Cormorant Garamond";
    return config;
  },
};
