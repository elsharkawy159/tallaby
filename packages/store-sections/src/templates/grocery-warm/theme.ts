/**
 * Gheit's tokens (`grocery-warm`, the pet food niche's template, a Liquid
 * theme on the kit, F-146h).
 *
 * Concept: a slow farm shop on wheat paper. The first screen sets big words
 * beside one wide photo of an olive grove; the aisles follow as a ruled list
 * led by the first aisle's photo, then the best sellers, the bakery story
 * overlapping its photo, one aisle's row, four plain promises, more of the
 * shop and a newsletter card with a photo of a fruit tree. The one memorable
 * thing is the ruled aisle list, like a handwritten shop board.
 *
 * Why it is not its pet neighbours: Hodn (`kids-warm`) opens on an arched
 * photo with category cards, Sabaha (`sabaha`) on a full-screen pool. Gheit
 * is the only type-led hero and the only ruled category list of the three.
 *
 * Design system (the tree template's palette and type, kept): white paper, a
 * wheat `#ebe0cb` shelf, terracotta brown `#8a4a2b` buttons (white on it
 * 6.8:1), ink `#2e241b`, muted `#6c5e4e` (6.3:1 on white, 4.8:1 on the
 * shelf), olive `#6b7a3a` for marks only. Cairo headings over Almarai, soft
 * 12px corners, a 1360px container. The photos are scenes, so the product
 * stage is a 1:1 cover. Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const GROCERY_WARM_KEY = "grocery-warm";
export const RADIUS = 12;

export const THEME = {
  palette: ["#f6efe2", "#ebe0cb", "#8a4a2b", "#6b7a3a"],
  colors: {
    primary: "#8a4a2b",
    secondary: "#ebe0cb",
    background: "#ffffff",
    foreground: "#2e241b",
    muted: "#6c5e4e",
    border: "#dccdb4",
    accent: "#6b7a3a",
  },
  fonts: { heading: "Cairo", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1360,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the wheat shelf.
  productPage: {
    thumbs: "bottom",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("يتناسب معه", "Goes well with") },
  },
  card: "compact",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
