/**
 * Souq's tokens (`souq`, the grocery niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: the supermarket's front window. The first screen is a moving
 * window of three aisle banners (fruit and veg, the bakery, the pantry), the
 * words over each photo; then the aisles as square tiles with their names on
 * a card, the most ordered on soft shelf cards with the aisles as chips over
 * them, a two-tone banner on the leaf green, one aisle's row, the promises,
 * the next best sellers and a sign-up band. The one memorable thing is the
 * three-banner window: the shop is many aisles, and it says so first.
 *
 * Why it is not its neighbours in food: Loaf (`loaf`) is one oven photo
 * under a big word with a minimal header; Khodar (`khodar`) opens on a search
 * box over a pale shelf; Lahma (`lahma`) is a poster on butcher's red. Souq
 * keeps the bar header with a categories menu, the columns footer, the only
 * slideshow hero of the industry and shelf cards.
 *
 * Design system (the tree look's, kept): white paper, leaf green `#2a702d` (deepened from the tree look's `#2f7d32` for contrast on the shelf)
 * for buttons (white on it 6.1:1, 5.1:1 on the shelf), ink `#1c2416`, a pale green `#e9eddc`
 * shelf, muted `#5e6955` (5.6:1 on white), a sunny `#ffcc33` for marks only,
 * never text. Lalezar headings over Changa, 16px corners. The products sit
 * whole on a square white stage. Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const SOUQ_KEY = "souq";
export const RADIUS = 16;

export const THEME = {
  palette: ["#f7f8f2", "#e9eddc", "#ffcc33", "#2a702d"],
  colors: {
    primary: "#2a702d",
    secondary: "#e9eddc",
    background: "#ffffff",
    foreground: "#1c2416",
    muted: "#5e6955",
    border: "#d8dfc6",
    accent: "#ffcc33",
  },
  fonts: { heading: "Lalezar", body: "Changa" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the brand band.
  productPage: { thumbs: "bottom", band: "brand", copy: { reviews: L("آراء المشترين", "Shopper reviews"), related: L("أضف إلى سلتك", "Add to your basket") } },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
