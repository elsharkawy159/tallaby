/**
 * Wahag's tokens (`gifts-luxe`, the candles and soap niche, a Liquid theme on
 * the kit, F-146h).
 *
 * Concept: a candlelit gallery. The first screen is a muted video of four
 * gold-lined candles burning behind centred words (its poster on a phone or
 * with reduced motion); then the categories as a ruled list beside the first
 * one's photo, the most ordered pieces on quiet portrait cards, what every
 * product's page lists in open numbered columns, the candles row, the range's
 * words on the charcoal panel with the candle jars rising out of it, the next
 * best sellers and a ruled sign-up. The one memorable thing is the candlelight
 * that moves.
 *
 * Why it is not its neighbours in handmade: Sabat (`gifts-warm`) opens split
 * on a kraft shelf, Fokhar (`fokhar`) on a bento of tiles, Tawla (`tawla`) on
 * big words beside a photo. Wahag keeps the bar header with its announcement
 * and the one-line footer.
 *
 * Design system (the tree template's, kept): white paper, a porcelain shelf
 * `#efe8de`, charcoal `#2a2522` for buttons and ink, champagne gold `#a8844f`
 * for marks only, never text. El Messiri headings over Readex Pro,
 * near-square 2px corners, a 1400px container. Motion: the video and the
 * kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const GIFTS_LUXE_KEY = "gifts-luxe";
export const RADIUS = 2;

export const THEME = {
  palette: ["#faf6f0", "#efe8de", "#2a2522", "#a8844f"],
  colors: {
    primary: "#2a2522",
    secondary: "#efe8de",
    background: "#ffffff",
    foreground: "#1f1b18",
    muted: "#665c54",
    border: "#e3d9cc",
    accent: "#a8844f",
  },
  fonts: { heading: "El Messiri", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1400,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs under the photo, reviews on the paper.
  productPage: { thumbs: "bottom", surface: "flat", band: "paper", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("لإكمال الهدية", "To complete the gift") } },
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
