/**
 * Mafrash's tokens (`mafrash`, the bedding and textiles niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a linen cupboard opened in daylight. The first screen is split in
 * two edge to edge: folded sheets filling one half, the words on the soft
 * band beside them; then the categories as captioned portrait cards, the
 * season's colours in framed cards, the fabrics on one photo beside four
 * ticked points, one category's row, the fabric story, the next new
 * pieces, the promises and a sign-up on the denim band. The one memorable
 * thing is the half that is all folded cloth.
 *
 * Why it is not its neighbours in home: Marmar fills the screen with one
 * room, Rokn opens on a captioned collage, Zarea on a bento of tiles, Tanzim
 * on a stage panel. Mafrash is the only split hero edge to edge and the only
 * framed cards in the industry.
 *
 * Design system (the tree template's palette and type, kept): white paper, a
 * linen `#efece6` shelf, a calm denim `#436596` for buttons (white on it
 * 5.9:1, 5:1 on the shelf; the tree's `#4a6fa5` deepened for contrast), ink `#1f2328`, muted `#5b6168` (6.3:1 on white, 5.3:1 on the shelf),
 * a pale sky `#dbe7f5` for marks only. Noto Kufi Arabic throughout, soft 14px
 * corners. The pack's square packshots sit whole on a white 1:1 stage.
 * Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const MAFRASH_KEY = "mafrash";
export const RADIUS = 14;

export const THEME = {
  palette: ["#fbfaf8", "#efece6", "#dbe7f5", "#436596"],
  colors: {
    primary: "#436596",
    secondary: "#efece6",
    background: "#ffffff",
    foreground: "#1f2328",
    muted: "#5b6168",
    border: "#e2ded5",
    accent: "#dbe7f5",
  },
  fonts: { heading: "Noto Kufi Arabic", body: "Noto Kufi Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on the paper.
  productPage: {
    thumbs: "side",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
