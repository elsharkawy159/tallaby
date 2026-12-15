/**
 * Rokn's tokens (`rokn`, the decor niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a styled shelf in a small decor studio. The first screen is a
 * collage: the words in the first column, the main photo in the middle and
 * two smaller photos of the range around it, each with its caption; then the
 * categories as round tiles in one centred row, the chosen pieces on centred
 * cards, the styling story on the walnut band, one category's row, a banner
 * inset on the cream shelf, more pieces, the promises and a letter on the
 * page. The one memorable thing is the collage, three photos set like
 * objects on a shelf.
 *
 * Why it is not its neighbours in home: Marmar fills the screen with one
 * room, Mafrash splits it edge to edge, Zarea opens on a bento of tiles,
 * Tanzim on a stage panel. Rokn is the only collage, the only round category
 * row and the only centred header in the industry.
 *
 * Design system (the tree template's palette and type, kept): white paper, a
 * cream `#f0e7dc` shelf, walnut `#7f5539` buttons (white on it 6.7:1, 5.3:1
 * on the shelf), ink `#2a2420`, muted `#675c53` (6.3:1 on white, 5.3:1 on the
 * shelf), honey `#f2cc8f` for marks only. Amiri headings over Noto Sans
 * Arabic, soft 18px corners. The pack's square packshots sit whole on a white
 * 1:1 stage. Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const ROKN_KEY = "rokn";
export const RADIUS = 18;

export const THEME = {
  palette: ["#faf6f1", "#f0e7dc", "#f2cc8f", "#7f5539"],
  colors: {
    primary: "#7f5539",
    secondary: "#f0e7dc",
    background: "#ffffff",
    foreground: "#2a2420",
    muted: "#675c53",
    border: "#e3d6c6",
    accent: "#f2cc8f",
  },
  fonts: { heading: "Amiri", body: "Noto Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the shelf.
  productPage: {
    thumbs: "bottom",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "classic",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
