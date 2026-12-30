/**
 * Nawl's tokens (`fashion-warm`, a Liquid theme on the kit, F-146h).
 *
 * Concept: a slow linen magazine. The first screen is a rail of wooden
 * hangers on a soft panel beside a calm headline; then category cards with
 * their names and piece counts on paper labels, the most-ordered pieces, and
 * how the pieces are chosen in three photos, like a short photo essay. A
 * terracotta band carries the season, and the page ends on a letter. The one
 * memorable thing is the three-photo essay.
 *
 * Why it is not its fashion neighbours (same niche group as Hareer and
 * Alwan): Hareer has a centred header, a brand footer and an editorial hero;
 * Alwan a bar header, a columns footer and a ticket hero. Nawl takes the
 * minimal header, the one-line footer and the split hero on a panel, Amiri
 * over Tajawal and 10px corners.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, a linen shelf `#ebe1d3`, warm ink `#2d241e`,
 *   terracotta `#9a4a2c` for buttons and the band (white on it 6.9:1), muted
 *   `#6b5d52` (6.4:1 on white, 4.9:1 on the linen), a hairline `#ddd0bf` and
 *   camel `#c79a6b` for marks only.
 * - Type. Amiri headings (a book serif) over Tajawal.
 * - Shape. Soft 10px corners, a 1360px container.
 * - Product stage. 4:5 cover (garments on hangers).
 * - Motion. The kit's own: the hero's words rise once; nothing else moves.
 *
 * No React here.
 */
import { L } from "../../../designs/_kit";
import type { ThemeSpec } from "../../kit/theme";

export const FASHION_WARM_KEY = "fashion-warm";
export const RADIUS = 10;

export const THEME = {
  palette: ["#f5efe6", "#ebe1d3", "#9a4a2c", "#c79a6b"],
  colors: {
    primary: "#9a4a2c",
    secondary: "#ebe1d3",
    background: "#ffffff",
    foreground: "#2d241e",
    muted: "#6b5d52",
    border: "#ddd0bf",
    accent: "#c79a6b",
  },
  fonts: { heading: "Amiri", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1360,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the linen shelf.
  productPage: { thumbs: "bottom", band: "shelf", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع تناسبها", "Pieces that suit it") } },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
