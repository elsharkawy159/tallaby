/**
 * Rashfa (`rashfa`, «رشفة», a sip): juices and cold drinks, a flagship theme
 * (ROADMAP F-179). Built, not released.
 *
 * Concept: the juice bar's fridge. Every drink stands in its own colour, and
 * the page is a row of colours before it is a list.
 *
 * - Colour: lilac `#dccbff` (shelf and hero), aubergine `#2e0b3d` (ink),
 *   raspberry `#a80f4c` (primary), lime `#d7f25c` (accent, under ink text),
 *   blush white `#fff6fa` (page); four drink colours as section settings.
 * - Type: Baloo Bhaijaan 2, round as a bottle's shoulder, over Tajawal.
 * - Device: the wave between bands.
 * - Home: splash hero, drops, flavour wall (signature), one big drink and a
 *   list, rounded cards, newsletter.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { drops, duo, flavourWall, splashHero, tallCards } from "./sections";

const RADIUS = 40;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const RASHFA = defineTheme({
  key: KEY,
  version: 1,
  name: L("رشفة", "Rashfa"),
  description: L("عصائر ومشروبات باردة: زجاجات بين الفواكه، وجدار أعمدة ملوّنة لكل نكهة لون، وأقسام بشكل قطرة.", "Juices and cold drinks: bottles among fruit, a wall of coloured columns with a colour per flavour, and drop-shaped categories."),
  category: "food",
  style: ["playful", "bold"],
  sortOrder: 11,
  changelog: "Rashfa v1.",
  palette: ["#dccbff", "#a80f4c", "#d7f25c", "#2e0b3d"],
  colors: { primary: "#a80f4c", secondary: "#dccbff", background: "#fff6fa", foreground: "#2e0b3d", muted: "#5d4568", border: "#e6d6ef", accent: "#d7f25c" },
  fonts: { heading: "Baloo Bhaijaan 2", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "4:5", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "end", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", headerBand(), { tone: "paper", shape: "float", logo_place: "center", cats: "none" }),
  footer: section("footer", footerBand(), { tone: "brand", edge: "scallop" }),
  home: [
    section("hero", splashHero(), { link: "/products" }),
    section("collections", drops()),
    section("products", flavourWall(), { link: "/products" }),
    section("duo", duo(), { link: "/products" }),
    section("tall", tallCards(), { link: "/products?sort=popularity" }),
    section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "page" }),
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
