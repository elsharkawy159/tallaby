/**
 * Nada's tokens (`nada`, the vitamins & supplements niche row of the health
 * industry, a Liquid theme on the kit, F-146h).
 *
 * Concept: a clean pharmacy shelf. The first screen is big plain type with a
 * small photo set into the heading's line, then square category tiles with
 * each name and count in a row under it; the one memorable thing is the order
 * of the page itself: promises, then the steps to order, then the questions
 * in two columns, every answer one tap away.
 *
 * Why it is not its health neighbours: Ward (`ward`) is a rose bento of three
 * photos with round category tiles; Safa (`beauty-luxe`) a dark banner photo
 * with a ruled category index. Nada keeps a minimal header and a sage brand
 * footer, the inline editorial hero, square tiles, framed cards, the kit's
 * promises, numbered steps on the sage shelf and a home FAQ.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, a pale sage shelf `#eef1ec`, deep sage
 *   `#3e6b57` for buttons and the footer (white on it 6.3:1), green-black ink
 *   `#1d2420`, muted `#5a635d` (6.2:1 on white, 5.5:1 on the shelf), a sage
 *   hairline `#e0e5dd` and a pale sage `#dfe9d5` for marks only, never text.
 * - Type. Almarai throughout, one family: bold headings, plain body.
 * - Shape. Soft 24px corners.
 * - Product stage. 1:1 cover.
 * - Motion. The kit's own: the hero's words rise once; nothing else moves.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const NADA_KEY = "nada";
export const RADIUS = 24;

export const THEME = {
  palette: ["#fbfbf9", "#eef1ec", "#dfe9d5", "#3e6b57"],
  colors: {
    primary: "#3e6b57",
    secondary: "#eef1ec",
    background: "#ffffff",
    foreground: "#1d2420",
    muted: "#5a635d",
    border: "#e0e5dd",
    accent: "#dfe9d5",
  },
  fonts: { heading: "Almarai", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1200,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs beside the photo, an outline button.
  productPage: {
    thumbs: "side",
    surface: "flat",
    button: "outline",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("أكمل روتينك", "Complete your routine") },
  },
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
