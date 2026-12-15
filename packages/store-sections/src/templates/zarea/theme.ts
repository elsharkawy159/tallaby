/**
 * Zarea's tokens (`zarea`, the plants and garden niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a small indoor nursery. The first screen is a bento: the message
 * on one tile, a tall plant photo beside it, the featured plant on its own
 * tile and a note on the leaf-green tile; then the categories as ringed
 * round tiles in a row, the newest plants on shelf cards, care in four
 * numbered steps over a wide photo, one category's row, plant corners pinned
 * like instant prints, more plants, the promises and a sign-up on the mint
 * band. The one memorable thing is the row of prints, each tilted out of
 * line.
 *
 * Why it is not its neighbours in home: Marmar fills the screen with one
 * room, Mafrash splits it edge to edge, Rokn opens on a captioned collage,
 * Tanzim on a stage panel. Zarea is the only bento, the only ringed category
 * row, the only shelf cards and the only photo prints in the industry.
 *
 * Design system (the tree template's palette and type, kept): white paper, a
 * sage `#e2e9d8` shelf, a deep leaf green `#2d6a4f` for buttons (white on it
 * 6.4:1, 5.1:1 on the shelf), ink `#17251b`, muted `#506052` (6.6:1 on white,
 * 5.4:1 on the shelf), mint `#d8f3dc` for marks only. Alexandria throughout,
 * soft 22px corners. The plants are photographed in their corners, so a 4:5
 * frame filled edge to edge keeps them alike. Motion: the kit's own reveals
 * only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const ZAREA_KEY = "zarea";
export const RADIUS = 22;

export const THEME = {
  palette: ["#f4f6ef", "#e2e9d8", "#d8f3dc", "#2d6a4f"],
  colors: {
    primary: "#2d6a4f",
    secondary: "#e2e9d8",
    background: "#ffffff",
    foreground: "#17251b",
    muted: "#506052",
    border: "#d0dbc2",
    accent: "#d8f3dc",
  },
  fonts: { heading: "Alexandria", body: "Alexandria" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): on the shelf, thumbs under the photo.
  productPage: {
    surface: "shelf",
    thumbs: "bottom",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("نباتات قد تعجبك", "Plants you may like") },
  },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
