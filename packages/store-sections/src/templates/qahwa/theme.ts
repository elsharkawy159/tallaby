/**
 * Qahwa's tokens (`qahwa`, the coffee gear niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a coffee corner's chalkboard. The first screen is a poster on the
 * dark roast band: one big Lalezar heading with three short tags stuck
 * around a small framed photo; then the categories as ringed round tiles in
 * a row, the most ordered tools on shelf cards, what to look at in each
 * tool in four numbered points beside a photo, one category's row, one wide
 * photo of the corner, more tools, the promises and a big sign-up on the
 * dark band. The one memorable thing is the big heading, set like the word
 * on a café sign.
 *
 * Why it is not its neighbours in kitchen: Matbakh opens on a search box over
 * a wide photo, Sufra split edge to edge on the green band, Beity on a
 * slideshow of banners. Qahwa is the only poster heading, the only ringed
 * category row, the only shelf cards and the only minimal header with the
 * wordmark footer in the industry.
 *
 * Design system (the tree template's palette and type, kept): white paper, a
 * latte `#e9e0d4` shelf, dark roast `#3b2a20` for buttons and the bands
 * (white on it 14:1), ink `#21160f`, muted `#66574a` (6.6:1 on white, 5.3:1
 * on the shelf), caramel `#e3a857` for marks only. Lalezar headings over
 * Tajawal text, 12px corners. The pack's square packshots sit whole on a
 * white 1:1 stage. Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const QAHWA_KEY = "qahwa";
export const RADIUS = 12;

export const THEME = {
  palette: ["#f6f2ec", "#e9e0d4", "#e3a857", "#3b2a20"],
  colors: {
    primary: "#3b2a20",
    secondary: "#e9e0d4",
    background: "#ffffff",
    foreground: "#21160f",
    muted: "#66574a",
    border: "#dacfbf",
    accent: "#e3a857",
  },
  fonts: { heading: "Lalezar", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the brand band.
  productPage: {
    thumbs: "bottom",
    band: "brand",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
