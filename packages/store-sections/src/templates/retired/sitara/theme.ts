/**
 * Sitara's tokens (`sitara`, the modest-wear niche, a Liquid theme on the
 * kit, F-146h).
 *
 * Concept: a modest-wear boutique's arched window. The first screen sets the
 * season's rail inside an arch beside the words, on a blush shelf; then the
 * categories as round rings in one row, the most-loved pieces on framed
 * cards, and a plum band for the season. The one memorable thing is the
 * arch.
 *
 * Why it is not its fashion neighbours: Hareer is an editorial lookbook with
 * square corners, Nawl a linen split hero with a filled photo, Zay a numbered
 * collage; Sitara takes the split hero with its photo in an arch, the round
 * category rail with rings, framed cards, the centred header, the plum brand
 * footer and a big sign-up on plum.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, a blush shelf `#efe7df`, deep warm ink
 *   `#2b2320`, plum `#6d3b47` for buttons, bands and the footer (white on it
 *   9.6:1), muted `#6b5f58` (6.4:1 on white, 5.1:1 on the shelf), a hairline
 *   `#e2d7cc` and a peach `#e9c9b3` for marks only.
 * - Type. El Messiri headings over Tajawal.
 * - Shape. Soft 14px corners, a 1280px container.
 * - Product stage. 4:5 cover (garments on rails).
 * - Motion. The kit's own: the hero's words rise once; nothing else moves.
 *
 * No React here.
 */
import { L } from "../../../designs/_kit";
import type { ThemeSpec } from "../../kit/theme";

export const SITARA_KEY = "sitara";
export const RADIUS = 14;

export const THEME = {
  palette: ["#faf7f4", "#efe7df", "#e9c9b3", "#6d3b47"],
  colors: {
    primary: "#6d3b47",
    secondary: "#efe7df",
    background: "#ffffff",
    foreground: "#2b2320",
    muted: "#6b5f58",
    border: "#e2d7cc",
    accent: "#e9c9b3",
  },
  fonts: { heading: "El Messiri", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): on a shelf, thumbs under the photo.
  productPage: { surface: "shelf", thumbs: "bottom", band: "paper", copy: { reviews: L("آراء العميلات", "Customer reviews"), related: L("تنسيقات تكمّلها", "Styles to go with it") } },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
