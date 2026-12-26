/**
 * Sukkar (`sukkar`, «سكّر», sugar): cakes, cupcakes and chocolate, a flagship
 * theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a patisserie window seen straight on. Cakes stand on stands of
 * different heights, under a striped awning.
 *
 * - Colour: cherry `#a3123a` (primary), strawberry milk `#ffe9ee` (page),
 *   whipped cream `#fff6e8` (shelf), cocoa `#3a1220` (ink), pistachio
 *   `#c4dd98` (accent, under ink text); icing pink is a section setting.
 * - Type: Lemonada bold, round as piped letters, over Tajawal.
 * - Device: scallops (piped cream, doilies) and the awning's stripes.
 * - Home: shop window hero, doily categories, cake stands (signature), paper
 *   cases, chocolate box, a cake made of product tiers, newsletter; the
 *   pink footer hangs under the awning.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { awningFooter, cakeStands, chocolateBox, creamNewsletter, doilies, fasciaHeader, paperCases, tierCake, windowHero } from "./sections";

const RADIUS = 32;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const SUKKAR = defineTheme({
  key: KEY,
  version: 1,
  name: L("سكّر", "Sukkar"),
  description: L(
    "كيك وكب كيك وشوكولاتة: واجهة حلواني تحت مظلة مخططة، ومنتجات تحت أغطية زجاجية على ستاندات بارتفاعات مختلفة، وعلبة شوكولاتة تملؤها المنتجات.",
    "Cakes, cupcakes and chocolate: a patisserie window under a striped awning, products under glass domes on stands of different heights, and a chocolate box filled with products.",
  ),
  category: "sweets",
  style: ["playful", "classic"],
  sortOrder: 16,
  changelog: "Sukkar v1.",
  palette: ["#a3123a", "#ff9fb8", "#c4dd98", "#3a1220"],
  colors: { primary: "#a3123a", secondary: "#fff6e8", background: "#ffe9ee", foreground: "#3a1220", muted: "#6b4250", border: "#f3c9d3", accent: "#c4dd98" },
  fonts: { heading: "Lemonada", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "brand" },
  card: "framed",
  header: section("header", fasciaHeader(), { tone: "shelf", logo_place: "center", nav: "pages", cats: "none" }),
  footer: section("footer", awningFooter(), { tone: "shelf" }),
  home: [
    section("hero", windowHero(), { link: "/products" }),
    section("collections", doilies()),
    section("products", cakeStands(), { link: "/products" }),
    section("cases", paperCases(), { link: "/products" }),
    section("box", chocolateBox(), { link: "/products?sort=popularity" }),
    section("tiers", tierCake(), { link: "/products" }),
    section("newsletter", creamNewsletter(), { form: "newsletter", layout: "photo", form_layout: "stacked", tone: "page", media_side: "end" }),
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
