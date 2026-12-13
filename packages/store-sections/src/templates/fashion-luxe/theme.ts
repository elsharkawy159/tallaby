/**
 * Hareer's tokens (`fashion-luxe`, a Liquid theme on the kit, plan task 8).
 *
 * Concept: a couture house's lookbook. The opening spread is the headline,
 * set as large as a magazine cover in a book-hand serif, with one framed
 * photo hung off-axis beside it; everything after it is quiet porcelain
 * paper, plum ink and room to breathe, so the dresses carry the colour.
 *
 * Design system (chosen with the frontend-design skill):
 * - Colour. Porcelain paper `#fdfbfa` (white with a breath of rose, not the
 *   warm cream every editorial default reaches for), aubergine ink `#26161f`
 *   for text, plum `#3b1f2e` for buttons and the footer band (white on it is
 *   14.8:1), a powder-rose shelf `#f2e8ea`, muted text `#6a5560` (6.6:1 on
 *   the paper, 5.7:1 on the shelf), a blush hairline `#e2d5d8` and an old-rose
 *   accent `#b98c78` for marks only, never text. Every text colour passes
 *   4.5:1 on both surfaces (`testLiquidTemplate` checks it).
 * - Type. Noto Naskh Arabic headings, an approved book hand that reads as an
 *   editorial serif at display sizes (the editorial hero sets it up to
 *   176px), over Alexandria, a wide geometric sans, for body text, prices and
 *   buttons: one classical voice, one modern, clearly distinct. No fashion
 *   niche template pairs them (fashion-warm and kasr use Amiri over Tajawal,
 *   yasmin Amiri over IBM Plex). No letter-spacing or uppercase on Arabic.
 * - Shape. Square corners (radius 0), the cut of a printed page; a 1360px
 *   container keeps line lengths short at 1440.
 * - Product stage. 4:5 cover, a portrait frame for clothes; a niche pack
 *   replaces it (dresses: 4:5 contain on white).
 * - Motion. The kit's own: the hero's words rise once on load, category tiles
 *   rise in turn, nothing else moves; reduced motion is honoured by the kit.
 *   The library sections keep the platform's reveal; no hover zoom.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const FASHION_LUXE_KEY = "fashion-luxe";
export const RADIUS = 0;

export const THEME = {
  palette: ["#fdfbfa", "#f2e8ea", "#3b1f2e", "#b98c78"],
  colors: {
    primary: "#3b1f2e",
    secondary: "#f2e8ea",
    background: "#fdfbfa",
    foreground: "#26161f",
    muted: "#6a5560",
    border: "#e2d5d8",
    accent: "#b98c78",
  },
  fonts: { heading: "Noto Naskh Arabic", body: "Alexandria" },
  radius: RADIUS,
  containerMaxWidth: 1360,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs under the photo, reviews on the paper.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع تكمّل الإطلالة", "Complete the look") },
  },
  card: "editorial",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
