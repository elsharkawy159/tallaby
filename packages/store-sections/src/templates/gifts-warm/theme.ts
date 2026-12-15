/**
 * Sabat's tokens (`gifts-warm`, the handmade gifts niche, a Liquid theme on
 * the kit, F-146h).
 *
 * Concept: a kraft-paper market table. A split first screen with the words on
 * the kraft shelf panel and the candles photo at the end; the seven
 * categories as square cards with their counts (a swipe row on a phone); the
 * most ordered pieces on shelf cards; the candle beside the range's words;
 * the pottery row; what every piece's page lists, ruled; the next best
 * sellers; and a sign-up beside dried bouquets. The one memorable thing is the
 * kraft shelf that frames the hero and the cards.
 *
 * Why it is not its neighbours in handmade: Wahag (`gifts-luxe`) opens on a
 * candle video, Fokhar (`fokhar`) on a bento of tiles, Tawla (`tawla`) on big
 * words beside a photo. Sabat keeps the centred header with the announcement
 * and the columns footer.
 *
 * Design system (the tree template's, kept): white paper, a kraft shelf
 * `#ebdfcc`, warm ink `#2e2620`, terracotta `#9a4a2c` for buttons (white on
 * it 6.2:1), sage `#7d8a5c` for marks only. Amiri headings over Readex Pro,
 * soft 12px corners, a 1360px container. Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const GIFTS_WARM_KEY = "gifts-warm";
export const RADIUS = 12;

export const THEME = {
  palette: ["#f6efe4", "#ebdfcc", "#9a4a2c", "#7d8a5c"],
  colors: {
    primary: "#9a4a2c",
    secondary: "#ebdfcc",
    background: "#ffffff",
    foreground: "#2e2620",
    muted: "#6b5d50",
    border: "#e0d2bd",
    accent: "#7d8a5c",
  },
  fonts: { heading: "Amiri", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1360,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the shelf.
  productPage: { thumbs: "bottom", band: "shelf", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("يتناسب معها", "Goes well with") } },
  card: "classic",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
