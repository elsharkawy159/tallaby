/**
 * Sabaha's tokens (`sabaha`, the fish and birds niche's template, a Liquid
 * theme on the kit, F-146h).
 *
 * Concept: a summer swim shop on pool-water paper. The first screen is the
 * pool itself, edge to edge, the words centred over it; the categories
 * follow as square tiles with their names on the photo (a swipe row on a
 * phone), then the shelf of best sellers on the pale-water band with
 * category chips, the shop's three words moving on the teal band, one
 * category's row, four promises, more of the shop and a slim sign-up strip.
 * The one memorable thing is the teal band of moving words, like lane ropes
 * across the page.
 *
 * Why it is not its pet neighbours: Gheit (`grocery-warm`) is type-led beside
 * a photo, Hodn (`kids-warm`) an arch on the peach shelf. Sabaha is the only
 * full-screen photo hero and the only moving words in the industry.
 *
 * Design system (the tree template's palette and type, kept): white paper, a
 * pale-water `#dff3f6` shelf, deep teal `#0e7490` buttons (white on it
 * 5.4:1), ink `#0b2a33`, muted `#4a6870` (6.0:1 on white, 5.2:1 on the
 * shelf), sand yellow `#fde68a` for marks only. Alexandria throughout, round
 * 20px corners. The photos are flat lays and scenes, so the product stage is
 * a 1:1 cover. Motion: the kit's own reveals and the moving words (paused for
 * reduced motion).
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const SABAHA_KEY = "sabaha";
export const RADIUS = 20;

export const THEME = {
  palette: ["#f4fbfc", "#dff3f6", "#fde68a", "#0e7490"],
  colors: {
    primary: "#0e7490",
    secondary: "#dff3f6",
    background: "#ffffff",
    foreground: "#0b2a33",
    muted: "#4a6870",
    border: "#c4e6ec",
    accent: "#fde68a",
  },
  fonts: { heading: "Alexandria", body: "Alexandria" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the teal band.
  productPage: {
    thumbs: "bottom",
    band: "brand",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("منتجات أخرى للشاطئ", "More for the beach") },
  },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
