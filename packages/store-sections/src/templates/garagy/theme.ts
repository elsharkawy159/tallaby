/**
 * Garagy's tokens (`garagy`, the car care niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a calm wash bay. The first screen is an indigo panel with the
 * words on one side and wash foam on a mirror on the other; the categories
 * follow as round chips in one centred row, the wash products as a row right
 * under them, four plain promises, the most ordered products on soft shelf
 * cards, how to order in four numbered steps, more of the shop and a letter
 * on the shelf. The one memorable thing is the indigo panel: one colour block
 * that frames the foam.
 *
 * Why it is not its auto neighbours: Garage (`garage`) is a poster, Moto
 * (`moto`) a helmet beside the words on the page, Kawetch (`tyre`) a size
 * search, Zeina (`zeina`) a bento, Kahraba (`kahraba`) big type. Garagy is
 * the only brand-colour panel hero and the only round category chips.
 *
 * Design system (the tree template's palette and type, kept): white paper, a
 * cool `#e6e9f3` shelf, indigo `#4338ca` buttons and the hero panel (white on
 * it 7.9:1), ink `#121a33`, muted `#515a76` (6.8:1 on white, 5.6:1 on the
 * shelf), periwinkle `#c7d2fe` for marks only. Noto Kufi Arabic throughout,
 * 14px corners. The photos are scenes, so the product stage is a 1:1 cover.
 * Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const GARAGY_KEY = "garagy";
export const RADIUS = 14;

export const THEME = {
  palette: ["#f6f7fb", "#e6e9f3", "#c7d2fe", "#4338ca"],
  colors: {
    primary: "#4338ca",
    secondary: "#e6e9f3",
    background: "#ffffff",
    foreground: "#121a33",
    muted: "#515a76",
    border: "#d3d8e8",
    accent: "#c7d2fe",
  },
  fonts: { heading: "Noto Kufi Arabic", body: "Noto Kufi Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo on the paper.
  productPage: {
    thumbs: "side",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("منتجات أخرى لسيارتك", "More for your car") },
  },
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
