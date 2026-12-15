/**
 * Lahma's tokens (`lahma`, the meat and poultry niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: the butcher's window poster. The first screen is the whole
 * section on butcher's red, the heading set huge under one framed photo of a
 * cut, like the paper sign in a butcher's window; then the kinds as round
 * photos, the most ordered with their names over the photo, a ruled guide to
 * the four kinds of meat, one kind's row, a banner overlapping its photo, the
 * next best sellers, the promises and a letter-like sign-up. The one
 * memorable thing is the red poster.
 *
 * Why it is not its neighbours in food: Loaf (`loaf`) is the oven photo
 * under a big word; Souq (`souq`) three moving aisle banners; Atara
 * (`atara`) a split panel on paprika. Lahma is the centred header with the
 * brand footer, the only poster hero of the industry and overlay cards.
 *
 * Design system (the tree look's, kept): white paper, butcher's red
 * `#9b1c1c` for buttons and the poster (white on it 8.2:1), ink `#241510`, a
 * cream `#efe6dc` shelf, muted `#665247` (6.0:1 on the shelf), mustard
 * `#f4c95d` for marks only, never text. Changa headings over Cairo, tight
 * 6px corners. Products whole on a square white stage. Motion: the kit's
 * own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const LAHMA_KEY = "lahma";
export const RADIUS = 6;

export const THEME = {
  palette: ["#faf7f3", "#efe6dc", "#f4c95d", "#9b1c1c"],
  colors: {
    primary: "#9b1c1c",
    secondary: "#efe6dc",
    background: "#ffffff",
    foreground: "#241510",
    muted: "#665247",
    border: "#e2d5c6",
    accent: "#f4c95d",
  },
  fonts: { heading: "Changa", body: "Cairo" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the brand band.
  productPage: { thumbs: "bottom", band: "brand", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") } },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
