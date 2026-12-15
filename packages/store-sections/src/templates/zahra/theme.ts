/**
 * Zahra's tokens (`zahra`, the fashion jewelry niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a jewelry box opened on a dressing table. The first screen is a
 * collage, the words in the first column with the pieces in a big photo
 * beside them and a second, lower photo at the end, like trays laid out;
 * blush and deep teal, round 14px corners. The section of its own is one
 * piece explained up close: its photo in a round frame between its four notes
 * (plating, chain, stones, care), because plated jewelry is bought on what
 * it is made of.
 *
 * Kept from the tree look (v6): the palette, El Messiri over Alexandria and
 * the 14px corners.
 *
 * Why it is not its neighbours: Masa (`jewelry-luxe`) is a dark inset window
 * and ruled cells; Kholkhal (`kholkhal`) a lilac arch with a finder; Fadda
 * (`fadda`) oversized type and a category index. Zahra is the collage, tall
 * category tiles fading into their names, category chips over the grid and
 * the round close-up.
 *
 * - Colour. White paper, a blush `#f6ebe6` shelf, ink `#1c2526`, teal
 *   `#1f4a4f` for buttons and bands (white on it is 10:1), muted `#5c6667`
 *   (5.9:1 on white, 5.2:1 on the shelf), rose `#d9a5a0` for marks only.
 * - Type. El Messiri, rounded and ornamental, for headings; Alexandria for text.
 * - Product stage. 1:1 contain on white.
 * - Motion. The kit's own reveals; no hover zoom.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const ZAHRA_KEY = "zahra";
export const RADIUS = 14;

export const THEME = {
  palette: ["#ffffff", "#f6ebe6", "#d9a5a0", "#1f4a4f"],
  colors: {
    primary: "#1f4a4f",
    secondary: "#f6ebe6",
    background: "#ffffff",
    foreground: "#1c2526",
    muted: "#5c6667",
    border: "#ead8d0",
    accent: "#d9a5a0",
  },
  fonts: { heading: "El Messiri", body: "Alexandria" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs under the photo, reviews on the paper.
  productPage: {
    surface: "flat",
    thumbs: "bottom",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "What buyers say"), related: L("تتناسق معها", "Wear it with") },
  },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
