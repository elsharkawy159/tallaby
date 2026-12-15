/**
 * Barber's tokens (`barber`, the men's grooming niche, a Liquid theme on the
 * kit, F-146h).
 *
 * Concept: a barbershop counter. The first screen is split in two, the words
 * on the deep green and the photo filling the other half; after it stone
 * paper, square tiles and tight corners, and the one memorable thing is the
 * green band that crosses the page under a wide counter photo, then the four
 * parts of grooming as cards (shaving, beard, clippers, styling).
 *
 * Why it is not its beauty neighbours: Pure (`pure`) is a calm sage split with
 * a photo on paper and a routine; Sage (`botanica`) an arched photo on honey;
 * Bombi (`beauty-bold`) a pink collage; Shaza (`perfumes-bold`) a dark
 * full-screen photo. Barber keeps a bar header with search and a green brand
 * footer, a split hero on the green with a second button to the contact page,
 * square category cards (a rail on a phone), plain cards with "View all" at
 * the foot, a wide banner and the grooming parts as cards.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, a stone shelf `#e2ddd3`, barbershop green
 *   `#1f3d36` for buttons and the bands (white on it 11.6:1), ink `#151515`,
 *   muted `#57534c` (7.6:1 on white, 5.5:1 on the stone), a stone hairline
 *   `#d2cbbd` and a brass gold `#c9a227` for marks only, never text.
 * - Type. Changa headings, condensed and firm, over Cairo for body text,
 *   prices and buttons. No letter-spacing or uppercase on Arabic.
 * - Shape. Tight 4px corners.
 * - Product stage. 1:1 cover (the men's grooming pack sets 1:1 contain on white).
 * - Motion. The kit's own: the hero's words rise once; nothing else moves.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const BARBER_KEY = "barber";
export const RADIUS = 4;

export const THEME = {
  palette: ["#f2f0eb", "#e2ddd3", "#c9a227", "#1f3d36"],
  colors: {
    primary: "#1f3d36",
    secondary: "#e2ddd3",
    background: "#ffffff",
    foreground: "#151515",
    muted: "#57534c",
    border: "#d2cbbd",
    accent: "#c9a227",
  },
  fonts: { heading: "Changa", body: "Cairo" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs under the photo, a green band.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "brand",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "classic",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
