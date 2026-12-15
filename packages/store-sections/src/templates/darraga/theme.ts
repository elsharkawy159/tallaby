/**
 * Darraga's tokens (`darraga`, the cycling niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: city riding, orange on sage. The first screen is split on the
 * burnt orange: the words beside two orange city bikes filling their half;
 * then the categories as round photos, the most ordered with their names over
 * the photo, the shop floor overlapping its words, the lights and gear in a
 * row, what to have before the first ride on square icon cards, the next best
 * sellers and a big sign-up on the sage shelf. The one memorable thing is the
 * orange half.
 *
 * Why it is not its neighbours in sports: Core (`core`) opens on a black
 * bento, Koora (`koora`) on a green poster, Stride (`stride`) on a ticket,
 * Basecamp (`basecamp`) on a full desert night, Sukoon (`yoga`) on a quiet
 * studio. Darraga keeps the minimal header and the columns footer.
 *
 * Design system (the tree look's, kept): white paper, a pale sage shelf
 * `#e6e8df`, a burnt orange for buttons and the hero, deepened from `#c2410c`
 * to `#b13b0b` so it reads on the shelf (4.9:1; white on it 6:1), dark olive
 * ink `#1b1f16`, a lime `#a3e635` for marks only. Readex Pro throughout,
 * 10px corners. Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const DARRAGA_KEY = "darraga";
export const RADIUS = 10;

export const THEME = {
  palette: ["#f5f6f2", "#e6e8df", "#a3e635", "#b13b0b"],
  colors: {
    primary: "#b13b0b",
    secondary: "#e6e8df",
    background: "#ffffff",
    foreground: "#1b1f16",
    muted: "#575d4f",
    border: "#d5d9cb",
    accent: "#a3e635",
  },
  fonts: { heading: "Readex Pro", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, the sage shelf band.
  productPage: { thumbs: "side", band: "shelf", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("إكسسوارات أخرى لدراجتك", "More for your bike") } },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
