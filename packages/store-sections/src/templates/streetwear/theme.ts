/**
 * Streetwear's tokens (`streetwear`, the t-shirts niche, a Liquid theme on
 * the kit, F-146h).
 *
 * Concept: a drop poster pasted on a street wall. The first screen is the
 * poster itself: the headline set huge on a black sheet, the photo under it
 * and a round sticker with the drop's number; then a black strip of moving
 * words, a bento of categories with the names on the photos, and a photo
 * wall like a shop's feed. The one memorable thing is the poster and its
 * sticker.
 *
 * Why it is not its fashion neighbours: Hareer is a quiet couture lookbook,
 * Vella a white shop window with a centred photo hero, Zay a calm basics
 * collage; Streetwear takes the editorial hero as a poster on black, the
 * bento category tiles, framed cards and the photo wall, with the bar header
 * and the one-line footer.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, black `#0b0b0b` for ink, buttons, the
 *   poster and the strips (white on it 19.8:1), concrete grey `#e9e9e9` for
 *   shelves, muted `#555555` (7.5:1 on white, 6.0:1 on the grey), a hairline
 *   `#d6d6d6` and acid lime `#d7ff3a` for marks only, never text.
 * - Type. Rubik throughout, heavy at display sizes. No letter-spacing or
 *   uppercase on Arabic.
 * - Shape. Square corners (radius 0), a 1320px container.
 * - Product stage. 1:1 cover (the shop's rail shots); the t-shirts pack sets
 *   1:1 contain on white.
 * - Motion. The kit's own: the hero's words rise once, the words strip moves
 *   slowly (paused for reduced motion).
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const STREETWEAR_KEY = "streetwear";
export const RADIUS = 0;

export const THEME = {
  palette: ["#ffffff", "#e9e9e9", "#d7ff3a", "#0b0b0b"],
  colors: {
    primary: "#0b0b0b",
    secondary: "#e9e9e9",
    background: "#ffffff",
    foreground: "#0b0b0b",
    muted: "#555555",
    border: "#d6d6d6",
    accent: "#d7ff3a",
  },
  fonts: { heading: "Rubik", body: "Rubik" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on a black band.
  productPage: { thumbs: "side", headingCase: "upper", band: "brand", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") } },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
