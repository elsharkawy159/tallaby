/**
 * Pure's tokens (`pure`, the skincare niche, a Liquid theme on the kit, plan task 9).
 *
 * Concept: a bathroom shelf in morning light. Every product stands whole on
 * its own small white stage inside a soft sage tray, the words are short
 * labels, and the one memorable thing is the routine: four large numbered
 * steps, in order, on a pale sage band.
 *
 * Why it is not Hareer (`fashion-luxe`) in other colours: Hareer is a couture
 * lookbook (a cover-size serif headline beside one framed photo, square
 * corners, tall category tiles, quiet plain cards, plum chrome). Pure is
 * soft and product-first: a split hero whose photo fills half the screen,
 * round category tiles in one row, the promises right after them, product
 * cards as sage trays with a filled pill button, rounded 20px corners, a
 * bar header and a columns footer, and a numbered routine section of its own.
 *
 * Design system (chosen with the frontend-design skill):
 * - Colour. Warm off-white paper `#faf8f3` (lighter and greener than the
 *   usual cream), deep sage `#4f6146` for buttons, the routine's numbers and
 *   the cart count (white on it 6.7:1), green-black ink `#26302a`, a pale
 *   sage shelf `#e9ede4` for the trays and the routine band, muted text
 *   `#5c665e` (5.6:1 on the paper, 5.0:1 on the shelf), a sage hairline
 *   `#dfe3d8` and a pale sage highlight `#d9e4cc` for marks only, never text.
 *   The old tree look's palette, but on warm paper instead of white.
 * - Type. El Messiri headings, an approved soft heading face whose rounded
 *   strokes match the 20px corners (Hareer and Botanica, the other beauty
 *   theme, set Noto Naskh Arabic), over Almarai, a plain, very readable sans
 *   for body text, prices and buttons. No letter-spacing or uppercase.
 * - Shape. 20px corners on photos, trays and the routine photo; a 44px button
 *   with 20px corners reads as a pill, and the card button is a full pill.
 * - Product stage. 1:1 cover for the theme's own photos (they are scenes,
 *   not cut-outs); the skincare pack replaces it with 1:1 contain on white,
 *   which the shelf card draws as a white stage in a sage tray.
 * - Motion. The kit's own: the hero's words rise once on load, the round
 *   category tiles rise in turn; nothing else moves. Reduced motion honoured.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const PURE_KEY = "pure";
export const RADIUS = 20;

export const THEME = {
  palette: ["#faf8f3", "#e9ede4", "#4f6146", "#26302a"],
  colors: {
    primary: "#4f6146",
    secondary: "#e9ede4",
    background: "#faf8f3",
    foreground: "#26302a",
    muted: "#5c665e",
    border: "#dfe3d8",
    accent: "#d9e4cc",
  },
  fonts: { heading: "El Messiri", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo on a shelf panel.
  productPage: {
    thumbs: "bottom",
    surface: "shelf",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("تكمل روتينك", "Complete your routine") },
  },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
