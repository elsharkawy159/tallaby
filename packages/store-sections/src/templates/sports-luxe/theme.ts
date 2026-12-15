/**
 * Madar's tokens (`sports-luxe`, the sportswear niche, a Liquid theme on the
 * kit, F-146h).
 *
 * Concept: a training-wear shop that sells by the fabric, like a lab sheet.
 * The first screen is a knit in close-up on a rounded panel with the words
 * on it; then tall category tiles with the name and the number of pieces on
 * a ruled line, the newest pieces with the categories as chips over them,
 * and the fabric guide: each fabric a close-up beside its name and what it
 * does. The one memorable thing is the fabric guide.
 *
 * Why it is not its fashion neighbours: Vella also opens on a full photo, but
 * centred, edge to edge and black and white; Madar sets it on a cobalt-lit
 * panel with the words at the start, takes the minimal header and the
 * cobalt brand footer, the image rows as a fabric guide, a round story photo
 * and a sign-up beside a photo.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, a pale ice shelf `#e8edfc`, graphite ink
 *   `#16191f`, cobalt `#2a45c8` for buttons, marks and the footer (white on
 *   it 7.6:1), muted `#5b616e` (6.3:1 on white, 5.4:1 on the ice), a hairline
 *   `#d9dde6` and a steel-blue `#b9c3e6` for marks only.
 * - Type. Changa headings (narrow and upright, like the numbers on a training
 *   top) over Readex Pro.
 * - Shape. 6px corners, a 1320px container.
 * - Product stage. The sportswear pack's (its content is the theme's own).
 * - Motion. The kit's own: the hero's words rise once; nothing else moves.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import { SPORTSWEAR } from "../editions/packs/fashion/sportswear";
import type { ThemeSpec } from "../kit/theme";

export const SPORTS_LUXE_KEY = "sports-luxe";
export const RADIUS = 6;

export const THEME = {
  palette: ["#ffffff", "#e8edfc", "#2a45c8", "#16191f"],
  colors: {
    primary: "#2a45c8",
    secondary: "#e8edfc",
    background: "#ffffff",
    foreground: "#16191f",
    muted: "#5b616e",
    border: "#d9dde6",
    accent: "#b9c3e6",
  },
  fonts: { heading: "Changa", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  productStage: SPORTSWEAR.productStage!,
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the paper.
  productPage: {
    thumbs: "bottom",
    band: "paper",
    copy: SPORTSWEAR.productPage?.copy ?? { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "editorial",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
