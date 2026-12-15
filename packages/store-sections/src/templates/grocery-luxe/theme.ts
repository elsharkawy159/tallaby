/**
 * Mazaq's tokens (`grocery-luxe`, the dates and nuts niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a quiet fine-food hall. The first screen is a slow, muted video
 * of wet tomatoes, chillies and broccoli edge to edge, the words centred on
 * its scrim; then the aisles as six tall photo tiles, the favourites on
 * plain centred cards with "View all" at their foot, the pantry story inset
 * on a soft panel, one aisle's row, the promises, the next favourites and a
 * quiet sign-up between two hairlines. Everything else is cream paper,
 * olive ink and saffron marks, centred and slow. The one memorable thing is
 * the video.
 *
 * Why it is not its neighbours in sweets: Roast (`roast`) opens on one still
 * photo of its drum; Halawa (`halawa`) on a tray with a ticket; Bunn (`bunn`)
 * on three numbered photos; Gheit (`grocery-warm`, its grocery niche group)
 * has the centred header. Mazaq is the bar header with the line
 * footer, the only video hero of the industry, tall aisle tiles and the
 * widest container.
 *
 * Design system (the tree look's, kept): white paper, deep olive `#2f3a24`
 * for buttons and ink-dark text (white on it 12:1), a cream `#efe8d8` shelf,
 * muted `#646a58` (4.6:1 on the shelf), saffron `#c8902f` for marks only,
 * never text. Noto Naskh Arabic headings over Readex Pro, near-square 4px
 * corners, a wide 1440px container. Products whole on a square white stage.
 * Motion: the kit's own reveals only; the video is muted and loops.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const GROCERY_LUXE_KEY = "grocery-luxe";
export const RADIUS = 4;

export const THEME = {
  palette: ["#faf6ee", "#efe8d8", "#2f3a24", "#c8902f"],
  colors: {
    primary: "#2f3a24",
    secondary: "#efe8d8",
    background: "#ffffff",
    foreground: "#1e2318",
    muted: "#646a58",
    border: "#e0d8c6",
    accent: "#c8902f",
  },
  fonts: { heading: "Noto Naskh Arabic", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs under the photo, reviews on the paper.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "paper",
    copy: { reviews: L("آراء عملائنا", "What our customers say"), related: L("يُقدَّم معه", "Serve it with") },
  },
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
