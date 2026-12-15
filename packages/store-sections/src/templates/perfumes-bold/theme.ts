/**
 * Shaza's tokens (`perfumes-bold`, the perfumes niche, a Liquid theme on the
 * kit, F-146h).
 *
 * Concept: a perfume house at night. The first screen is one dark photo edge
 * to edge (the crystal-capped bottle against a red wall) with the words at
 * its start; after it white paper, every bottle on the same pale stage, and
 * the one memorable thing: a single bottle explained part by part (cap,
 * fragrance, glass base), then the saffron, rose and oud on the oxblood band.
 *
 * Why it is not its beauty neighbours: Bombi (`beauty-bold`) is a pink collage
 * with big-type categories; Pure (`pure`) a sage split hero with a routine;
 * Sage (`botanica`) an olive arched hero with how it is made. Shaza keeps a
 * bar header and a ruled line footer, a full-screen dark hero, portrait
 * category tiles named on a dark fade in a sideways rail, centred cards on the
 * 3:4 packshot stage, the bottle's parts beside its photo and promises as icons.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, a pale rose shelf `#f7ecee`, oxblood
 *   `#8c1230` for buttons and the band (white on it 9.4:1), near-black ink
 *   `#170c10`, muted `#5f5258` (7.3:1 on white, 6.3:1 on the shelf), a rose
 *   hairline `#ecd9de` and a saffron gold `#d9a425` for marks only, never text.
 * - Type. Alexandria headings, wide and modern, over Tajawal for body text,
 *   prices and buttons. No letter-spacing or uppercase on Arabic.
 * - Shape. 12px corners and a 1320px container.
 * - Product stage. 3:4 cover on a warm pale grey `#f1efee`: one shoot.
 * - Motion. The kit's own: the hero's words rise once; nothing else moves.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const PERFUMES_BOLD_KEY = "perfumes-bold";
export const RADIUS = 12;

export const THEME = {
  palette: ["#ffffff", "#f7ecee", "#8c1230", "#d9a425"],
  colors: {
    primary: "#8c1230",
    secondary: "#f7ecee",
    background: "#ffffff",
    foreground: "#170c10",
    muted: "#5f5258",
    border: "#ecd9de",
    accent: "#d9a425",
  },
  fonts: { heading: "Alexandria", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  productStage: { ratio: "3:4", fit: "cover", background: "#f1efee" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo on a card, an oxblood band.
  productPage: {
    thumbs: "side",
    surface: "card",
    band: "brand",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
