/**
 * Sukoon's tokens (`yoga`, the yoga niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a quiet studio shop. The first screen is editorial: a calm heading
 * with an empty studio framed beside the whole text column; then the
 * categories as ruled rows led by a photo, the most ordered on plain square
 * cards, the studio by day beside its words on the linen shelf, the mats in a
 * row, the props as four square photos with what each is for, the next best
 * sellers and a ruled sign-up letter. The one memorable thing is the space:
 * nothing on the brand colour but the buttons.
 *
 * Why it is not its neighbours in sports: Core (`core`) opens on a black
 * bento, Koora (`koora`) on a green poster, Stride (`stride`) on a ticket,
 * Darraga (`darraga`) split on burnt orange, Basecamp (`basecamp`) on a full
 * desert night. Sukoon keeps the minimal header and the one-line footer.
 *
 * Design system (the tree look's, kept): white paper, a linen shelf
 * `#ebe6dd`, charcoal ink `#232622`, a sage green for buttons, deepened from
 * `#6b8f71` (white on it was 3.6:1) to `#4a6d50` (white 5.8:1, 4.7:1 on the
 * shelf), a sand `#e8d8c3` for marks only. Almarai throughout, soft 24px
 * corners. Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const YOGA_KEY = "yoga";
export const RADIUS = 24;

export const THEME = {
  palette: ["#f7f5f1", "#ebe6dd", "#e8d8c3", "#4a6d50"],
  colors: {
    primary: "#4a6d50",
    secondary: "#ebe6dd",
    background: "#ffffff",
    foreground: "#232622",
    muted: "#5d625b",
    border: "#ddd6ca",
    accent: "#e8d8c3",
  },
  fonts: { heading: "Almarai", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1200,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): on the shelf, thumbs beside, an outline button.
  productPage: { surface: "shelf", thumbs: "side", button: "outline", gallery: "end", band: "paper", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("أدوات أخرى لتمرينك", "More gear for your practice") } },
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
