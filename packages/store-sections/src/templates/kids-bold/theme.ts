/**
 * Farfoosh's tokens (`kids-bold`, the school supplies niche, a Liquid theme on
 * the kit, F-146h).
 *
 * Concept: a loud colour box. The first screen is a collage: a wooden rainbow
 * large with two framed photos beside it (game pawns, a marble run), each
 * captioned; then the categories as tall photos with their names on them, the
 * most ordered on plain cards with category links, the playroom in a circle,
 * the wooden toys in a row, the kinds in huge moving words on the cobalt band,
 * the next best sellers and a slim sign-up strip. The one memorable thing is
 * the moving cobalt band.
 *
 * Why it is not its neighbours in kids: Farha (`farha`) opens on a slideshow,
 * Bambino (`bambino`) split on an arch, Hadaya (`hadaya`) on a poster of big
 * words. Farfoosh keeps the centred header and the columns footer.
 *
 * Design system (the tree look's, kept): white paper, a pale yellow shelf
 * `#fff4d6`, navy ink `#1b1f3b`, a cobalt `#1f5fd1` for buttons and the band
 * (white on it 5.8:1, 5.3:1 on the shelf), a sunny yellow `#ffc83d` for marks
 * only. Baloo Bhaijaan 2 headings over Rubik, round 24px corners, a 1280px
 * container. Motion: the moving words and the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const KIDS_BOLD_KEY = "kids-bold";
export const RADIUS = 24;

export const THEME = {
  palette: ["#ffffff", "#fff4d6", "#1f5fd1", "#ffc83d"],
  colors: {
    primary: "#1f5fd1",
    secondary: "#fff4d6",
    background: "#ffffff",
    foreground: "#1b1f3b",
    muted: "#555b75",
    border: "#e6e3f0",
    accent: "#ffc83d",
  },
  fonts: { heading: "Baloo Bhaijaan 2", body: "Rubik" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo on a card, the cobalt band.
  productPage: { thumbs: "side", surface: "card", band: "brand", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("ألعاب قد تعجبك", "Toys you may like") } },
  card: "compact",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
