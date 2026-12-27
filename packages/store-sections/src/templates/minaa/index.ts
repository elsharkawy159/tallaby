/**
 * Minaa (`minaa`, «ميناء», a port): machinery, tools and workplace safety, a
 * flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a container port. A crane lowers a machine beside a ship, and the
 * goods stand in the yard inside open containers.
 *
 * - Colour: container teal `#0c5c6b` (primary), crane orange `#ff9b45`
 *   (accent, under ink text), sea fog `#e2e9e8` (page), wet steel `#bfd3d6`
 *   (shelf), night sea `#0d1f27` (ink); the rust, ochre and navy paints and
 *   the crates' wood are section settings.
 * - Type: Noto Kufi Arabic at 900, painted over the steel's ribs, over Almarai.
 * - Device: corrugated steel with its corner castings, lock rods, and the
 *   lattice girder of the crane.
 * - Home: the hanging generator beside a painted container, categories as
 *   closed container doors, safety gear as mandatory signs, the yard with a
 *   container per product (signature), machines in wooden crates, a forklift
 *   with one product on its forks, a form inside an open container.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { closedDoors, containerNewsletter, craneHero, forklift, girderHeader, nightFooter, signBoard, theYard, woodenCrates } from "./sections";

const RADIUS = 4;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const MINAA: TemplateDefinition = defineTheme({
  key: KEY,
  version: 1,
  name: L("ميناء", "Minaa"),
  description: L(
    "معدات وسلامة مهنية: رافعة تُنزل مولدًا بجوار سفينة، والمنتجات في حاويات ملوّنة مفتوحة مرصوصة في الساحة.",
    "Machinery and safety: a crane lowers a generator beside a ship, and products stand in open coloured containers stacked in the yard.",
  ),
  category: "business",
  style: ["bold", "classic"],
  sortOrder: 48,
  changelog: "Minaa v1.",
  palette: ["#0c5c6b", "#ff9b45", "#e2e9e8", "#a8402c"],
  colors: { primary: "#0c5c6b", secondary: "#bfd3d6", background: "#e2e9e8", foreground: "#0d1f27", muted: "#3b525b", border: "#a7bfc3", accent: "#ff9b45" },
  fonts: { heading: "Noto Kufi Arabic", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "side", surface: "shelf", band: "brand" },
  card: "framed",
  header: section("header", girderHeader(), { tone: "brand", logo_place: "start", cats: "none", nav: "pages" }),
  footer: section("footer", nightFooter(), { tone: "ink" }),
  home: [
    section("hero", craneHero(), { link: "/products" }),
    section("collections", closedDoors()),
    section("wear", signBoard(), { link: "/products" }),
    section("products", theYard(), { link: "/products" }),
    section("machines", woodenCrates(), { link: "/products" }),
    section("lifting", forklift(), { link: "/products" }),
    section("newsletter", containerNewsletter(), { form: "newsletter", layout: "banner", tone: "page", form_layout: "stacked" }),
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
