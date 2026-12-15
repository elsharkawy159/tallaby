/**
 * Ward's tokens (`ward`, the pharmacy & personal care niche of the health
 * industry, a Liquid theme on the kit, F-146h).
 *
 * Concept: everyday care in three rooms (face, body, hair). The first screen
 * is a bento of three photos, one per room, with the words on the largest;
 * the categories are round tiles; the one memorable thing is the rose: the
 * product cards carry their names on the photo, and the promises sit in a
 * ruled row like a shop's shelf labels.
 *
 * Why it is not its health neighbours: Nada (`nada`) is plain sage type with
 * a small photo and a home FAQ; Safa (`beauty-luxe`) a dark banner and a ruled
 * category index. Ward keeps a centred header and a columns footer, the bento
 * hero, round category tiles (a rail on a phone), overlay cards, ruled
 * promises, how to order as a ruled list and a split newsletter.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, a blush shelf `#f2e9e6`, rose `#9b3d5a`
 *   for buttons (white on it 6.9:1), plum-brown ink `#2e2326`, muted `#6e5f62`
 *   (6.1:1 on white, 5.1:1 on the blush), a hairline `#e6d8d3` and a pale
 *   pink `#f1c6c9` for marks only, never text.
 * - Type. Amiri headings, a classic book hand, over Noto Naskh Arabic for
 *   body text, prices and buttons. No letter-spacing or uppercase.
 * - Shape. Soft 20px corners.
 * - Product stage. 4:5 cover (the cards carry their names on the photo).
 * - Motion. The kit's own: the hero's words rise once; nothing else moves.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const WARD_KEY = "ward";
export const RADIUS = 20;

export const THEME = {
  palette: ["#fbf8f6", "#f2e9e6", "#f1c6c9", "#9b3d5a"],
  colors: {
    primary: "#9b3d5a",
    secondary: "#f2e9e6",
    background: "#ffffff",
    foreground: "#2e2326",
    muted: "#6e5f62",
    border: "#e6d8d3",
    accent: "#f1c6c9",
  },
  fonts: { heading: "Amiri", body: "Noto Naskh Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1240,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo on a shelf panel.
  productPage: {
    thumbs: "bottom",
    surface: "shelf",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("أكمل روتينك", "Finish the routine") },
  },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
