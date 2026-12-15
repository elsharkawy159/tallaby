/**
 * Hadaya's tokens (`hadaya`, the kids' gifts niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a birthday poster. The first screen is the brand blue as a poster:
 * the words set large beside a wooden rainbow in a small frame; then the
 * categories as rings with their counts, the most ordered gifts on shelf
 * cards, wrapped boxes overlapping their words, the first category in a row,
 * the occasions in large moving words, the next best sellers, four product
 * promises and a split sign-up on the peach shelf. The one memorable thing is
 * the poster.
 *
 * Why it is not its neighbours in kids: Farha (`farha`) opens on a moving
 * slideshow, Bambino (`bambino`) split on a soft arch, Farfoosh (`kids-bold`)
 * on a collage. Hadaya keeps the bar header with a categories menu and the
 * one-line footer.
 *
 * Design system (the tree look's, kept): white paper, a peach shelf
 * `#ffe4d1`, a toy blue `#3b4cca` for buttons and the poster (white on it
 * 6.8:1, 5.6:1 on the shelf), navy ink `#1e2a5a`, a sunshine yellow `#ffcc4d`
 * for marks only. Baloo Bhaijaan 2 throughout, round 22px corners. Motion: the
 * moving words and the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const HADAYA_KEY = "hadaya";
export const RADIUS = 22;

export const THEME = {
  palette: ["#fff7f0", "#ffe4d1", "#ffcc4d", "#3b4cca"],
  colors: {
    primary: "#3b4cca",
    secondary: "#ffe4d1",
    background: "#ffffff",
    foreground: "#1e2a5a",
    muted: "#56607f",
    border: "#f5d8c2",
    accent: "#ffcc4d",
  },
  fonts: { heading: "Baloo Bhaijaan 2", body: "Baloo Bhaijaan 2" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): a card, thumbs under the photo, the blue band.
  productPage: { surface: "card", thumbs: "bottom", band: "brand", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") } },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
