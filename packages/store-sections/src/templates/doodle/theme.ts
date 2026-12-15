/**
 * Doodle's tokens (`doodle`, the stationery niche's template, a wooden toy
 * shop, a Liquid theme on the kit, F-146h).
 *
 * Concept: a bright toy box. The first screen is a bento of tiles: the
 * words, the wooden dinosaurs by the window, the shop's featured toy and a
 * cherry note; then every category as a round photo in one swipe row, the
 * most ordered toys on overlay cards, "why wood?" in a round photo inside a
 * coloured ring, the blocks row, what to check before choosing on cards with
 * round icons, the next best sellers and a sign-up beside its words on the
 * mint shelf. The one memorable thing is the round photo in its ring.
 *
 * Why it is not its neighbours in books: Hekaya (`hekaya`) opens split on a
 * navy panel, Toot (`kids-luxe`) on a video. Doodle keeps the bar header and
 * the brand footer.
 *
 * Design system (the tree template's, kept): white paper, a mint shelf
 * `#dceee6`, navy ink `#1d3557`, a cherry red for buttons, deepened from
 * `#d62839` to `#c22436` so it reads on the mint shelf (4.8:1; white on it
 * 5.8:1), a sunny yellow `#ffd166` for marks only, never text. Lemonada
 * headings over Tajawal, round 24px corners. Motion: the kit's own reveals
 * only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const DOODLE_KEY = "doodle";
export const RADIUS = 24;

export const THEME = {
  palette: ["#f1faee", "#dceee6", "#ffd166", "#c22436"],
  colors: {
    primary: "#c22436",
    secondary: "#dceee6",
    background: "#ffffff",
    foreground: "#1d3557",
    muted: "#4d5f78",
    border: "#cfe3d9",
    accent: "#ffd166",
  },
  fonts: { heading: "Lemonada", body: "Tajawal" },
  radius: RADIUS,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): the card surface, thumbs under the photo, reviews on the brand band.
  productPage: { surface: "card", thumbs: "bottom", band: "brand", copy: { reviews: L("آراء المشترين", "Buyer reviews"), related: L("ألعاب أخرى قد تعجبك", "More toys you may like") } },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "productStage" | "motion" | "productPage" | "card">;
