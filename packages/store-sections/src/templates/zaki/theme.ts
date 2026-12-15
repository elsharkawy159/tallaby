/**
 * Zaki's tokens (`zaki`, the lighting and smart home niche, a Liquid theme on
 * the kit, F-146h).
 *
 * Concept: a bright room on a clear afternoon. The first screen is split in
 * two halves, the words on the page and the room photo framed in a soft
 * panel beside them; then the categories as a numbered index led by one big
 * tile, the selected pieces on centred cards, what the shop writes down for
 * every product as a ruled list, one category as a swipe row, a wide banner,
 * the shop's questions answered right on the home, more products, and a
 * sign-up. The one memorable thing is the answered questions on the home: a
 * smart device buyer's doubts are about setup, not looks.
 *
 * Why it is not its neighbours in electronics: Arena (`arena`) is a
 * full-screen dark photo with near-black bands; Atheer (`electronics-luxe`) a
 * quiet video banner; Zaki keeps the minimal header with the columns footer,
 * the panel split hero, the index category list and centred cards.
 *
 * Design system (the tree look's, kept): white paper, a pale green-grey
 * `#e3ebe7` shelf, deep green ink `#13221c`, a teal `#0d6b64` for buttons
 * (white on it 6.4:1; the tree's `#0f766e` read 4.4:1 on the shelf, so it is
 * one step deeper), muted `#4d5c55` (6.9:1 on white, 5.8:1 on the shelf) and
 * a warm yellow `#fcd34d` for marks only, never text. Noto Kufi Arabic
 * throughout, 14px corners. Square white stage for the products. Motion: the
 * kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const ZAKI_KEY = "zaki";
export const RADIUS = 14;

export const THEME = {
  palette: ["#f5f7f6", "#e3ebe7", "#fcd34d", "#0d6b64"],
  colors: {
    primary: "#0d6b64",
    secondary: "#e3ebe7",
    background: "#ffffff",
    foreground: "#13221c",
    muted: "#4d5c55",
    border: "#d3ddd8",
    accent: "#fcd34d",
  },
  fonts: { heading: "Noto Kufi Arabic", body: "Noto Kufi Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the paper.
  productPage: { thumbs: "bottom", band: "paper", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") } },
  card: "classic",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
