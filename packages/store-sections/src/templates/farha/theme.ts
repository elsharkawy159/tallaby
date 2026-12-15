/**
 * Farha's tokens (`farha`, the toys niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a toy shop window. The first screen is a slideshow of three toy
 * scenes (blocks, a wooden tool kit, animals on picture books) with a pill
 * button over each; then the categories as square cards in one swipe row on a
 * phone, the most ordered toys on framed cards, a two-tone tomato band beside
 * wooden animals, what every product page tells you on round icon cards, and a
 * big sign-up band. The one memorable thing is the moving shop window.
 *
 * Why it is not its neighbours in kids: Bambino (`bambino`) opens split on a
 * soft arch, Hadaya (`hadaya`) on a brand poster of big words, Farfoosh
 * (`kids-bold`) on a collage of three photos. Farha keeps the centred header
 * and the tomato brand footer.
 *
 * Design system (the tree look's, kept): white paper, a warm cream shelf
 * `#fdeed6`, plum ink `#2a2140`, a tomato red for buttons, deepened from
 * `#c8432f` to `#b53b28` so it reads on the cream (5.1:1; white on it 5.8:1),
 * a sunny yellow `#ffc83d` for marks only, never text. Lemonada headings over
 * Baloo Bhaijaan 2, round 22px corners. Motion: the slideshow and the kit's
 * own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const FARHA_KEY = "farha";
export const RADIUS = 22;

export const THEME = {
  palette: ["#fffaf2", "#fdeed6", "#ffc83d", "#b53b28"],
  colors: {
    primary: "#b53b28",
    secondary: "#fdeed6",
    background: "#ffffff",
    foreground: "#2a2140",
    muted: "#6a5f7c",
    border: "#f4dcb8",
    accent: "#ffc83d",
  },
  fonts: { heading: "Lemonada", body: "Baloo Bhaijaan 2" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the brand band.
  productPage: { thumbs: "bottom", band: "brand", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("ألعاب أخرى قد تعجبك", "More toys you may like") } },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
