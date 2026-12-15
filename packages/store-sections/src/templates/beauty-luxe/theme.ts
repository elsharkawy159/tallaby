/**
 * Safa's tokens (`beauty-luxe`, the medical devices niche row of the health
 * industry, a Liquid theme on the kit, F-146h).
 *
 * Concept: a quiet skincare atelier. The first screen is one framed photo of
 * blank white bottles on a dark panel, the words centred on it; after it
 * porcelain paper and hairlines, and the one memorable thing is the ruled
 * index of categories with the first one's photo large beside it, read like a
 * catalogue's contents page.
 *
 * Why it is not its health neighbours: Nada (`nada`) is plain sage type with a
 * small photo and a home FAQ; Ward (`ward`) a rose bento with round tiles and
 * names on the photos. Safa keeps a minimal header and a ruled line footer,
 * the framed banner hero, the ruled category index, plain tall cards with
 * "View all" at the foot, a wide story photo, icon promises and a sign-up
 * that asks the subscriber's skin type.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, a porcelain shelf `#f1eee9`, aubergine-black
 *   `#2a2527` for ink, buttons and the panel (white on it 15:1), ink
 *   `#1f1b1c`, muted `#6b6460` (5.9:1 on white, 5.1:1 on the porcelain), a
 *   hairline `#e3ded7` and a nude taupe `#8a6a50` for marks only.
 * - Type. El Messiri headings over Noto Sans Arabic for body text, prices and
 *   buttons. No letter-spacing or uppercase on Arabic.
 * - Shape. Near-square 2px corners and a wide 1400px container.
 * - Product stage. 4:5 cover (tall portrait cards).
 * - Motion. The kit's own: the hero's words rise once; nothing else moves.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const BEAUTY_LUXE_KEY = "beauty-luxe";
export const RADIUS = 2;

export const THEME = {
  palette: ["#fbfaf8", "#f1eee9", "#2a2527", "#a8876b"],
  colors: {
    primary: "#2a2527",
    secondary: "#f1eee9",
    background: "#ffffff",
    foreground: "#1f1b1c",
    muted: "#6b6460",
    border: "#e3ded7",
    accent: "#8a6a50",
  },
  fonts: { heading: "El Messiri", body: "Noto Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1400,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs under the photo.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "What our customers say"), related: L("يكمّل روتينك", "Completes your ritual") },
  },
  card: "editorial",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
