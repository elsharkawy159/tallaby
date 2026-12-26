/**
 * Farfasha (`farfasha`, «فرفشة», cheering up): toys, a flagship theme (ROADMAP
 * F-179). Built, not released.
 *
 * Concept: a floor full of building bricks. Everything on the page is thick
 * plastic with round studs on top, and toys stand on it, ride on it or lean
 * on it.
 *
 * - Colour: signal yellow `#ffcb05` (accent and hero, under ink text), violet
 *   `#5b2bd1` (primary), night violet `#1c1340` (ink), warm white `#fffbe6`
 *   (page), pale yellow `#ffeeb0` (shelf); tomato, sky and grass bricks are
 *   section settings.
 * - Type: Kufam black, as square as a brick, over Rubik.
 * - Device: the brick (studs, lit top, thick lower edge). Buttons are bricks
 *   that press down.
 * - Home: heading built as a tower with a pile of toys beside it, the brick
 *   wall of categories and products (signature), a toy train, a dinosaur
 *   beside a stack of plates, a jigsaw of best sellers, crayons, newsletter.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { blockWall, brickFooter, brickHeader, brickNewsletter, crayons, jigsaw, plushTower, towerHero, toyTrain } from "./sections";

const RADIUS = 14;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const FARFASHA = defineTheme({
  key: KEY,
  version: 1,
  name: L("فرفشة", "Farfasha"),
  description: L(
    "ألعاب أطفال: عنوان مبني من المكعبات، وجدار من مكعبات ملوّنة للأقسام والمنتجات، وقطار يحمل الألعاب، وقطع لغز متشابكة.",
    "Toys: a heading built from bricks, a wall of coloured bricks for categories and products, a train that carries toys, and jigsaw pieces that lock together.",
  ),
  category: "kids",
  style: ["playful", "bold"],
  sortOrder: 20,
  changelog: "Farfasha v1.",
  palette: ["#ffcb05", "#5b2bd1", "#ff6a4d", "#1c1340"],
  colors: { primary: "#5b2bd1", secondary: "#ffeeb0", background: "#fffbe6", foreground: "#1c1340", muted: "#574d73", border: "#eadb9f", accent: "#ffcb05" },
  fonts: { heading: "Kufam", body: "Rubik" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", brickHeader(), { tone: "paper", logo_place: "start", cats: "none" }),
  footer: section("footer", brickFooter(), { tone: "brand" }),
  home: [
    section("hero", towerHero(), { link: "/products" }),
    section("products", blockWall(), { link: "/products" }),
    section("train", toyTrain(), { link: "/products" }),
    section("plush", plushTower(), { link: "/products" }),
    section("puzzle", jigsaw(), { link: "/products?sort=popularity" }),
    section("crayons", crayons(), { link: "/products" }),
    section("newsletter", brickNewsletter(), { form: "newsletter", layout: "photo", form_layout: "stacked", tone: "page", media_side: "end" }),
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
    ...OWN.bind,
  },
  primary: "newest",
});
