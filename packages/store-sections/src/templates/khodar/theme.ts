/**
 * Khodar's tokens (`khodar`, the fresh produce niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: the greengrocer's scale. The first screen asks one question over
 * the store's own search box, on a rounded panel cut from the market photo:
 * a produce shopper knows what they want and types it. Then the kinds as
 * square tiles with their names on a card, the first kind's row at once,
 * the story on a wide soft band, the most ordered on plain square cards with
 * the kinds as chips, the promises and the next best sellers. The one
 * memorable thing is the search box as the first thing on the page.
 *
 * Why it is not its neighbours in food: Loaf (`loaf`) is one oven photo
 * under a big word; Souq (`souq`) a moving window of three aisle banners;
 * Lahma (`lahma`) a red poster. Khodar is the bar header with the line
 * footer, the only search hero of the industry and plain square cards.
 *
 * Design system (the tree look's, kept): white paper, market green `#16803c`
 * for buttons (white on it 5.0:1), ink `#13261a`, a pale green `#eef7ec`
 * shelf (green on it 4.6:1), muted `#4c5e51`, a sunny `#ffd43b` for marks
 * only, never text. Tajawal throughout, 16px corners. Products whole on a
 * square white stage. Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const KHODAR_KEY = "khodar";
export const RADIUS = 16;

export const THEME = {
  palette: ["#ffffff", "#eef7ec", "#ffd43b", "#16803c"],
  colors: {
    primary: "#16803c",
    secondary: "#eef7ec",
    background: "#ffffff",
    foreground: "#13261a",
    muted: "#4c5e51",
    border: "#dcebd8",
    accent: "#ffd43b",
  },
  fonts: { heading: "Tajawal", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the shelf.
  productPage: { thumbs: "bottom", band: "shelf", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") } },
  card: "compact",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
