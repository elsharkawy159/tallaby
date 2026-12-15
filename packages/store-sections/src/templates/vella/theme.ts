/**
 * Vella's tokens (`vella`, the sleepwear niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a black-and-white shop window at night. The first screen is one
 * photo edge to edge with the words centred on it; after it everything is
 * white paper and black ink, square-cut, with one red used only for marks.
 * The one memorable thing is the black band that crosses the page twice:
 * the wide banner and the big moving words of what the shop sells.
 *
 * Why it is not its fashion neighbours: Hareer (`fashion-luxe`) is a plum
 * lookbook (centred header, editorial hero, a book-hand serif); Madar
 * (`sports-luxe`) is a cobalt fabric lab; Vella keeps the bar header and a
 * black brand footer, a centred full-screen hero, tall photo tiles with a
 * "Shop now" under each, a black wide banner and a moving words line.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, black `#131316` for ink, buttons and the
 *   bands (white on it 18.6:1), a pale grey shelf `#f4f4f5`, muted grey
 *   `#5e5e63` (6.4:1 on white, 5.9:1 on the shelf), a hairline `#e4e4e7` and
 *   one red `#d22b2e` for marks only, never text.
 * - Type. Rubik throughout, one family: bold display, plain body. No
 *   letter-spacing or uppercase on Arabic.
 * - Shape. Square corners (radius 0) and a wide 1400px container.
 * - Product stage. 4:5 cover (garments); the sleepwear pack sets 1:1 contain on white.
 * - Motion. The kit's own: the hero's words rise once, the words line moves
 *   slowly (paused for reduced motion); nothing else moves.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const VELLA_KEY = "vella";
export const RADIUS = 0;

export const THEME = {
  palette: ["#ffffff", "#f4f4f5", "#131316", "#d22b2e"],
  colors: {
    primary: "#131316",
    secondary: "#f4f4f5",
    background: "#ffffff",
    foreground: "#131316",
    muted: "#5e5e63",
    border: "#e4e4e7",
    accent: "#d22b2e",
  },
  fonts: { heading: "Rubik", body: "Rubik" },
  radius: RADIUS,
  containerMaxWidth: 1400,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs under the photo.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "classic",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
