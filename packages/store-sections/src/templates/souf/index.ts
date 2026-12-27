/**
 * Souf (`souf`, «صوف», wool): crochet, knitting and embroidery, a flagship
 * theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a granny-square blanket. A crochet giraffe sits on its edge, the
 * strand of its ball runs under the heading, and the blanket hangs down the
 * page with a product in every square.
 *
 * - Colour: avocado `#575c0e` (primary: hero and footer), oatmeal `#f6eadb`
 *   (page), raw wool `#e8d9b8` (shelf), dark brown `#2a1b18` (ink, and the
 *   round that joins the squares), persimmon `#ff8d52` (accent, under ink
 *   text); mustard, teal and cream yarns are section settings.
 * - Type: Baloo Bhaijaan 2 at 800, round and thick as yarn, over Almarai.
 * - Device: the crochet stitch, drawn: the granny square's rounds of three
 *   fat stitches, the shell-stitch edge, and rows of small V stitches.
 * - Home: the giraffe on the shell edge; the blanket (signature: a patchwork
 *   without a hole for any number of products, each in its own rounds);
 *   categories as sunburst squares along a scarf; bags and clothes on wooden
 *   pegs over a painted wall; yarn and tools on the label of a wide basket;
 *   embroidery as linen cloths in hoops; the form beside the armchair.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { blanket, blanketEdge, chairNewsletter, hoops, pegs, scarf, shellFooter, shellHeader, yarnBasket } from "./sections";

const RADIUS = 20;
/** The inner pages open under a small wool edge, like the one hanging over the hero. */
const { section, pages } = flagshipParts(KEY, RADIUS, "padding-block-start: 18px; background: radial-gradient(circle at 50% 0, var(--sf-shelf) 0 15px, #8f7748 15.5px 16.5px, transparent 17px) 50% 0 / 36px 18px repeat-x, linear-gradient(var(--sf-sun), var(--sf-sun)) 0 0 / 100% 19px no-repeat;");

export const SOUF: TemplateDefinition = defineTheme({
  key: KEY,
  version: 1,
  name: L("صوف", "Souf"),
  description: L(
    "كروشيه وتريكو وتطريز: زرافة كروشيه على حافة غطاء ملوّن، وكل منتج في مربع من مربعات الغطاء.",
    "Crochet, knitting and embroidery: a crochet giraffe on the edge of a colourful blanket, with a product in each of its squares.",
  ),
  category: "handmade",
  style: ["warm", "playful"],
  sortOrder: 52,
  changelog: "Souf v1.",
  palette: ["#575c0e", "#e8d9b8", "#ff8d52", "#2a1b18"],
  colors: { primary: "#575c0e", secondary: "#e8d9b8", background: "#f6eadb", foreground: "#2a1b18", muted: "#5f4a40", border: "#d6c39c", accent: "#ff8d52" },
  fonts: { heading: "Baloo Bhaijaan 2", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "brand" },
  card: "framed",
  header: section("header", shellHeader(), { tone: "shelf", logo_place: "start", cats: "none", nav: "pages" }),
  footer: section("footer", shellFooter(), { tone: "brand" }),
  home: [
    section("hero", blanketEdge(), { link: "/products" }),
    section("products", blanket(), { link: "/products" }),
    section("collections", scarf()),
    section("pegs", pegs(), { link: "/products" }),
    section("basket", yarnBasket()),
    section("hoops", hoops(), { link: "/products" }),
    section("newsletter", chairNewsletter(), { form: "newsletter", layout: "banner", tone: "page", form_layout: "stacked" }),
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
    "products.heading": "products.primary.title",
    "collections.heading": "categories.title",
    ...OWN.bind,
  },
  primary: "newest",
});
