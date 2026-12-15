/**
 * Masa's tokens (`jewelry-luxe`, the gold jewelry niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a jeweller's vitrine. The first screen is one lit window, a dark
 * panel inset from the page edges with the gold inside it and the words
 * centred on it; everything after it is porcelain paper, ink black and
 * champagne hairlines, centred and slow, so the gold carries the colour.
 * The section of its own is the ruled ledger of what every piece states
 * (karat, weight, making charge, size): a gold shop sells by those numbers.
 *
 * Kept from the tree look (v4): the palette, Amiri over Readex Pro, the
 * near-square 2px corners and the wide 1440px container.
 *
 * Why it is not its neighbours: Karat (`karat`) is a playful poster on plum
 * with round category rings; Saat (`saat`) a midnight half beside a watch on
 * a stage; Tibr (`jewelry-warm`) an oxblood band beside a framed photo. Masa
 * is the only one on a dark inset panel, the only centred grid of plain
 * cards, and the only ruled ledger.
 *
 * - Colour. Porcelain `#ffffff` paper and `#efebe4` shelf, ink `#161514`,
 *   ink-black `#1c1b19` buttons and footer (white on it is 17:1), muted
 *   `#6a645c` (5.6:1 on white, 4.8:1 on the shelf), champagne `#b4935c` for
 *   marks only, never text.
 * - Type. Amiri, a book serif, for headings; Readex Pro for text and prices.
 *   No letter-spacing or uppercase on Arabic.
 * - Product stage. 1:1 contain on white: a pack's packshots stand whole.
 * - Motion. The kit's own reveals; no hover zoom.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const JEWELRY_LUXE_KEY = "jewelry-luxe";
export const RADIUS = 2;

export const THEME = {
  palette: ["#faf8f4", "#efebe4", "#1c1b19", "#b4935c"],
  colors: {
    primary: "#1c1b19",
    secondary: "#efebe4",
    background: "#ffffff",
    foreground: "#161514",
    muted: "#6a645c",
    border: "#e2dcd2",
    accent: "#b4935c",
  },
  fonts: { heading: "Amiri", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs under the photo, reviews on the paper.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "editorial",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
