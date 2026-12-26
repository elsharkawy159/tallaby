/**
 * Aleef (`aleef`, «أليف», a pet): pet food and supplies, a flagship theme
 * (ROADMAP F-179). Built, not released.
 *
 * Concept: a pet shop with one door per animal. The animals lean over the
 * shop's half door, look out of round windows and leave their paw on things.
 *
 * - Colour: sky `#b5dfff` (shelf), pale sky `#e6f4ff` (page), royal navy
 *   `#14213d` (ink), burnt tomato `#a9320b` (primary), sun yellow `#ffd02e`
 *   (accent, under ink text); the house colours are section settings.
 * - Type: Marhey bold, bouncy as a drawn sign, over Vazirmatn.
 * - Device: the paw stamp, the bone, the wobbly blob, and speech bubbles for
 *   names and prices.
 * - Home: half-door hero, a street of doors (signature), food-bag cards, toy
 *   box, a perch the products hang from, beds, a list of bones, newsletter;
 *   the footer stands behind a white picket fence.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { boneList, bubbleNewsletter, cosyCorner, doorStreet, fenceFooter, foodBags, halfDoorHero, perch, skyHeader, toyBox } from "./sections";

const RADIUS = 28;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const ALEEF = defineTheme({
  key: KEY,
  version: 1,
  name: L("أليف", "Aleef"),
  description: L(
    "مستلزمات الحيوانات: كلب وقطة يطلّان من باب المتجر، وشارع من البيوت الملوّنة بباب لكل قسم، وصندوق ألعاب، ومنتجات معلّقة على غصن.",
    "Pet supplies: a dog and a cat leaning over the shop's half door, a street of coloured houses with a door per category, a toy box, and products hanging from a perch.",
  ),
  category: "pets",
  style: ["playful", "bold"],
  sortOrder: 19,
  changelog: "Aleef v1.",
  palette: ["#b5dfff", "#a9320b", "#ffd02e", "#14213d"],
  colors: { primary: "#a9320b", secondary: "#b5dfff", background: "#e6f4ff", foreground: "#14213d", muted: "#43506b", border: "#a9d2f2", accent: "#ffd02e" },
  fonts: { heading: "Marhey", body: "Vazirmatn" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", skyHeader(), { tone: "shelf", logo_place: "start", cats: "none" }),
  footer: section("footer", fenceFooter(), { tone: "shelf" }),
  home: [
    section("hero", halfDoorHero(), { link: "/products" }),
    section("collections", doorStreet()),
    section("products", foodBags(), { link: "/products" }),
    section("toys", toyBox(), { link: "/products" }),
    section("friends", perch(), { link: "/products" }),
    section("cosy", cosyCorner(), { link: "/products" }),
    section("bones", boneList(), { link: "/products?sort=popularity" }),
    section("newsletter", bubbleNewsletter(), { form: "newsletter", layout: "photo", form_layout: "stacked", tone: "page", media_side: "start" }),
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
