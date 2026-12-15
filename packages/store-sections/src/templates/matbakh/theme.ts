/**
 * Matbakh's tokens (`matbakh`, the cookware niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a busy kitchen counter. The first screen is a wide banner photo
 * with one question in the middle over the store's search box ("what are
 * you cooking?"); then the departments as square tiles with their names on
 * the photos, the newest pieces on centred cards with the categories as
 * pills over them, the kitchen story split in two colours, one category's
 * row, what the shop carries on four icon cards, more new pieces, the
 * promises and a sign-up banner on the carrot band. The one memorable thing
 * is the search box in the middle of the first photo.
 *
 * Why it is not its neighbours in kitchen: Sufra opens split edge to edge on
 * the green band, Qahwa on a big poster heading, Beity on a slideshow of
 * banners. Matbakh is the only search hero, the only named square tiles and
 * the only icon cards in the industry.
 *
 * Design system (the tree template's palette and type, with its orange
 * deepened): white paper, a cool green-grey `#f1f4f2` shelf, a burnt carrot
 * `#c2410c` for buttons (white on it 5.2:1, 4.7:1 on the shelf; the tree's
 * `#e85d04` held white text at 3.6:1), ink `#14201a`, muted `#4d5a52` (7:1
 * on white, 6.5:1 on the shelf), butter `#ffd166` for marks only. Readex Pro
 * throughout, 14px corners. The pack's square packshots sit whole on a white
 * 1:1 stage. Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const MATBAKH_KEY = "matbakh";
export const RADIUS = 14;

export const THEME = {
  palette: ["#ffffff", "#f1f4f2", "#ffd166", "#c2410c"],
  colors: {
    primary: "#c2410c",
    secondary: "#f1f4f2",
    background: "#ffffff",
    foreground: "#14201a",
    muted: "#4d5a52",
    border: "#e1e7e3",
    accent: "#ffd166",
  },
  fonts: { heading: "Readex Pro", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on the shelf.
  productPage: {
    thumbs: "side",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
