/**
 * Lamaa (`lamaa`, «لمعة», a sparkle): jewelry and accessories, a flagship
 * theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a jeweller's velvet tray under a lamp. One necklace is as wide as
 * the page and the heading lies in its bowl; every other piece has its own
 * cushion.
 *
 * - Colour: peacock velvet `#0c4058` (primary), deep water `#071f2c` (ink),
 *   rose plaster `#efc4b6` (shelf), pearl rose `#faeae3` (page), gold
 *   `#ecbd5e` (accent, under ink text); the six stones are section settings.
 * - Type: Noto Naskh Arabic, one even line like bent gold wire, over Vazirmatn.
 * - Device: gold beads on a line, and the facets of a cut stone.
 * - Home: necklace hero with pieces on its second chain, categories in cut
 *   stones, the velvet tray (signature), a loupe over an engraving, earrings
 *   in the links of a bracelet, silver on black stone, newsletter on plaster.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { beadFooter, braceletLinks, cutStones, loupe, necklaceHero, plasterNewsletter, silverStone, velvetHeader, velvetTray } from "./sections";

const RADIUS = 0;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const LAMAA: TemplateDefinition = defineTheme({
  key: KEY,
  version: 1,
  name: L("لمعة", "Lamaa"),
  description: L(
    "مجوهرات وإكسسوارات: قلادة بعرض الصفحة والعنوان داخلها، وأقسام في أحجار ملوّنة، وصينية مخمل لكل قطعة فيها مكان.",
    "Jewelry and accessories: a necklace as wide as the page with the heading inside it, categories in coloured cut stones, and a velvet tray with a cushion for every piece.",
  ),
  category: "jewelry",
  style: ["luxe", "bold"],
  sortOrder: 34,
  changelog: "Lamaa v1.",
  palette: ["#0c4058", "#efc4b6", "#ecbd5e", "#faeae3"],
  colors: { primary: "#0c4058", secondary: "#efc4b6", background: "#faeae3", foreground: "#071f2c", muted: "#41525b", border: "#e3b9ab", accent: "#ecbd5e" },
  fonts: { heading: "Noto Naskh Arabic", body: "Vazirmatn" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "side", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", velvetHeader(), { tone: "brand", logo_place: "start", cats: "none" }),
  footer: section("footer", beadFooter(), { tone: "ink" }),
  home: [
    section("hero", necklaceHero(), { link: "/products" }),
    section("collections", cutStones()),
    section("products", velvetTray(), { link: "/products" }),
    section("loupe", loupe()),
    section("links", braceletLinks(), { link: "/products" }),
    section("silver", silverStone(), { link: "/products" }),
    section("newsletter", plasterNewsletter(), { form: "newsletter", layout: "banner", tone: "shelf" }),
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
