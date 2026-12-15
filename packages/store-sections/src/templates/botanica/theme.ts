/**
 * Sage's tokens (`botanica`, the hair care niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: from the plant to the bottle. The first screen is rosemary pots in
 * an arch on a pale honey panel, the categories are round framed tiles, and
 * the one memorable thing is the making: three numbered steps (the plant, the
 * press, the bottle), each with its own photo, in order down the page.
 *
 * Why it is not its beauty neighbours: Pure (`pure`) is a sage split hero
 * with a photo that fills half the screen, a rail of round tiles and a
 * numbered routine band; Bombi (`beauty-bold`) a pink collage; Shaza
 * (`perfumes-bold`) a dark full-screen photo. Sage keeps a minimal header and
 * a columns footer, an arched photo on the start side, ringed category tiles
 * in a centred grid, centred cards, the photographed making steps, what sets
 * the products apart as a bento, and a letter-style newsletter.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, a pale honey shelf `#e9e0c8`, deep olive
 *   `#2d3a22` for ink and buttons (white on it 12.5:1), muted `#5e6650`
 *   (5.9:1 on white, 4.6:1 on the shelf), a honey hairline `#ddd2b6` and a
 *   honey highlight `#e6c97e` for marks only, never text.
 * - Type. Noto Naskh Arabic headings, a book hand, over IBM Plex Sans Arabic
 *   for body text, prices and buttons. No letter-spacing or uppercase.
 * - Shape. Soft 24px corners.
 * - Product stage. 1:1 cover (the bottles are photographed in scenes).
 * - Motion. The kit's own: the hero's words rise once; nothing else moves.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const BOTANICA_KEY = "botanica";
export const RADIUS = 24;

export const THEME = {
  palette: ["#f6f1e3", "#e9e0c8", "#d9b45a", "#2d3a22"],
  colors: {
    primary: "#2d3a22",
    secondary: "#e9e0c8",
    background: "#ffffff",
    foreground: "#2d3a22",
    muted: "#5e6650",
    border: "#ddd2b6",
    accent: "#e6c97e",
  },
  fonts: { heading: "Noto Naskh Arabic", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1240,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, a shelf band.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("من نفس القسم", "From the same range") },
  },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
