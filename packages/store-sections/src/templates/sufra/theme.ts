/**
 * Sufra's tokens (`sufra`, the tableware niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a laid table. The first screen is split edge to edge: a set table
 * filling one half, the words on the deep green band beside it; then the
 * departments on portrait tiles with their counts, the table set on plain
 * square cards on the cream shelf, the care story beside a round photo, one
 * department's row, a banner whose photo overlaps its words, more pieces,
 * the questions beside their heading and a sign-up card. The one memorable
 * thing is the round photo, like a plate seen from above.
 *
 * Why it is not its neighbours in kitchen: Matbakh opens on a search box over
 * a wide photo, Qahwa on a big poster heading, Beity on a slideshow of
 * banners. Sufra is the only split hero, the only round story photo and the
 * only centred header in the industry.
 *
 * Design system (the tree template's palette and type, kept): white paper, a
 * cream `#ece3d2` shelf, a deep green `#2f5d50` for buttons (white on it
 * 7.3:1, 5.9:1 on the shelf), ink `#1f2a26`, muted `#5d655f` (5.9:1 on white,
 * 4.7:1 on the shelf), sand gold `#f0c987` for marks only. Noto Kufi Arabic
 * headings on Almarai, 10px corners. The pack's square packshots sit whole on
 * a white 1:1 stage. Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const SUFRA_KEY = "sufra";
export const RADIUS = 10;

export const THEME = {
  palette: ["#f8f4ec", "#ece3d2", "#f0c987", "#2f5d50"],
  colors: {
    primary: "#2f5d50",
    secondary: "#ece3d2",
    background: "#ffffff",
    foreground: "#1f2a26",
    muted: "#5d655f",
    border: "#e0d6c4",
    accent: "#f0c987",
  },
  fonts: { heading: "Noto Kufi Arabic", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): on a card, thumbs beside the photo.
  productPage: {
    surface: "card",
    thumbs: "side",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
