/**
 * Bombi's tokens (`beauty-bold`, the makeup niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a makeup counter in colour. The first screen is a collage of three
 * colour-block flat lays, the categories are big words you can tap, and the
 * one memorable thing is the hot pink band that crosses the page twice: the
 * promise list beside a dark flat lay, and the shades' names moving in big type.
 *
 * Why it is not its beauty neighbours: Pure (`pure`) is a calm sage shelf with
 * a split hero and a numbered routine; Sage (`botanica`) is an olive farm
 * story with an arched hero; Shaza (`perfumes-bold`) is an oxblood full-screen
 * photo with a bottle explained in parts. Bombi keeps a centred header and a
 * pink brand footer, a collage hero, big-type categories, framed cards on a
 * blush shelf with category chips, a two-tone story and a moving words line.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, a blush shelf `#fde3ee`, hot pink
 *   `#c2185b` for buttons and the bands (white on it 5.9:1), near-black ink
 *   `#1f0f19`, muted `#6d5664` (6.6:1 on white, 5.4:1 on the blush), a pink
 *   hairline `#f2cddc` and a deep violet `#5e1f8c` for marks only.
 * - Type. Lalezar display, loud and round, over Tajawal for body text, prices
 *   and buttons. No letter-spacing or uppercase on Arabic.
 * - Shape. Round 20px corners and a 1300px container.
 * - Product stage. 1:1 cover (the flat lays are scenes, not cut-outs).
 * - Motion. The kit's own: the hero's words rise once, the words line moves
 *   slowly (paused for reduced motion); nothing else moves.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const BEAUTY_BOLD_KEY = "beauty-bold";
export const RADIUS = 20;

export const THEME = {
  palette: ["#fff6f9", "#fde3ee", "#c2185b", "#5e1f8c"],
  colors: {
    primary: "#c2185b",
    secondary: "#fde3ee",
    background: "#ffffff",
    foreground: "#1f0f19",
    muted: "#6d5664",
    border: "#f2cddc",
    accent: "#5e1f8c",
  },
  fonts: { heading: "Lalezar", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1300,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo on a card, a pink band.
  productPage: {
    thumbs: "side",
    surface: "card",
    band: "brand",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
