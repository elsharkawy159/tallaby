/**
 * Koora's tokens (`koora`, the football niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a team's kit room. The first screen is a pitch-green poster: the
 * words set large beside an empty goal in a small frame; then the categories
 * as square photos with their names on them, the most ordered on framed cards
 * with category pills, a goal on a grass pitch inset on the pale green shelf,
 * the training gear in a row, how to order for a whole team in four numbered
 * steps, the next best sellers, four promises and a green sign-up banner. The
 * one memorable thing is the team order steps.
 *
 * Why it is not its neighbours in sports: Core (`core`) opens on a black
 * bento, Stride (`stride`) on a ticket, Darraga (`darraga`) split on burnt
 * orange, Basecamp (`basecamp`) on a full desert night, Sukoon (`yoga`) on a
 * quiet studio. Koora keeps the bar header and the one-line footer.
 *
 * Design system (the tree look's, kept): white paper, a pale pitch shelf
 * `#e2ebe3`, a pitch green for buttons and the poster, deepened from
 * `#15803d` to `#13733a` so it reads on the shelf (4.9:1; white on it 5.9:1),
 * dark green ink `#0e1f14`, a referee yellow `#facc15` for marks only.
 * Changa headings over Cairo, tight 8px corners. Motion: the kit's own
 * reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const KOORA_KEY = "koora";
export const RADIUS = 8;

export const THEME = {
  palette: ["#f4f7f4", "#e2ebe3", "#facc15", "#13733a"],
  colors: {
    primary: "#13733a",
    secondary: "#e2ebe3",
    background: "#ffffff",
    foreground: "#0e1f14",
    muted: "#4a5c50",
    border: "#cfdcd1",
    accent: "#facc15",
  },
  fonts: { heading: "Changa", body: "Cairo" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the green band.
  productPage: { thumbs: "bottom", band: "brand", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("جهّز الفريق", "Kit out the team") } },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
