/**
 * Basecamp's tokens (`basecamp`, the outdoor and camping niche, a Liquid theme
 * on the kit, F-146h).
 *
 * Concept: a desert outfitter at night. The first screen is a full-screen
 * desert camp after dark under a scrim, the words at its start; then the
 * kinds of trip as tall photos fading into their names, the most ordered on
 * framed cards on the product stage, a canyon camp on the sand shelf, the
 * tents in a row, what every product page lists on the pine band, the next
 * best sellers and a big sign-up on the sand. The one memorable thing is the
 * night camp.
 *
 * Why it is not its neighbours in sports: Core (`core`) opens on a black
 * bento, Koora (`koora`) on a green poster, Stride (`stride`) on a ticket,
 * Darraga (`darraga`) split on burnt orange, Sukoon (`yoga`) on a quiet
 * studio. Basecamp keeps the centred header and the pine brand footer.
 *
 * Design system (the tree look's, kept): white paper, a sand shelf
 * `#ded6c4`, one deep pine `#1f2b24` for ink and buttons (white on it 14.7:1),
 * muted deepened from `#5b6159` to `#545a52` so it reads on the sand (4.9:1),
 * a desert amber `#e0922f` for marks only. Changa throughout, 6px corners.
 * Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const BASECAMP_KEY = "basecamp";
export const RADIUS = 6;

export const THEME = {
  palette: ["#efeadf", "#ded6c4", "#e0922f", "#1f2b24"],
  colors: {
    primary: "#1f2b24",
    secondary: "#ded6c4",
    background: "#ffffff",
    foreground: "#1f2b24",
    muted: "#545a52",
    border: "#d6cdb8",
    accent: "#e0922f",
  },
  fonts: { heading: "Changa", body: "Changa" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): on the shelf, thumbs beside the photo.
  productPage: { surface: "shelf", thumbs: "side", band: "shelf", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("معدات أخرى لرحلتك", "More gear for your trip") } },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
