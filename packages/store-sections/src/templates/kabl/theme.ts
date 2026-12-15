/**
 * Kabl's tokens (`kabl`, the chargers and cables niche, a Liquid theme on the
 * kit, F-146h).
 *
 * Concept: a charging counter you search first. The first screen is a wide
 * photo banner with one question over the store's search box ("what do you
 * need to charge?"); then the kinds as photo tiles with the name on a paper
 * tag, the store's first category as a swipe row, what every product page
 * lists (watts, port, length) as numbered ruled lines, the most ordered
 * pieces on soft shelf cards, a wide inset banner and a ruled sign-up row.
 * The one memorable thing is the search box in the first screen.
 *
 * Why it is not its neighbours in mobile accessories: Volt (`volt`) opens on
 * a bento with a product tile and framed cards; Wasla (`wasla`) is a
 * square-cut panel slideshow. Kabl takes the centred header with the
 * one-line footer, the search banner, tag tiles and shelf cards.
 *
 * Design system (the tree look's, with its blue one step deeper so it reads
 * on the shelf, 5.6:1): white paper, navy ink `#0f172a`, an
 * electric blue `#1d4ed8` for buttons (white on it 6.7:1), a cool grey
 * `#e7ebf0` shelf, muted `#4b5563` (7.6:1 on white, 6.3:1 on the shelf), a
 * soft yellow `#fde68a` for marks only, never text. IBM Plex Sans Arabic
 * throughout, 12px corners. The products sit whole on a square white stage.
 * Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const KABL_KEY = "kabl";
export const RADIUS = 12;

export const THEME = {
  palette: ["#f6f7f9", "#e7ebf0", "#fde68a", "#1d4ed8"],
  colors: {
    primary: "#1d4ed8",
    secondary: "#e7ebf0",
    background: "#ffffff",
    foreground: "#0f172a",
    muted: "#4b5563",
    border: "#d7dde5",
    accent: "#fde68a",
  },
  fonts: { heading: "IBM Plex Sans Arabic", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on the shelf.
  productPage: { thumbs: "side", band: "shelf", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") } },
  card: "classic",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
