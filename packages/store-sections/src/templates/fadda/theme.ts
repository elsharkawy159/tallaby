/**
 * Fadda's tokens (`fadda`, the silver jewelry niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a silversmith's studio sheet. The first screen is type: the
 * heading set as large as a poster in Readex Pro, one ring in a small framed
 * photo off to one side; the categories follow as a numbered index with the
 * first one's photo, the rings sit on framed paper cards, and the section of
 * its own is the studio's terms: metal, finish, size and care in ruled rows,
 * the way a maker writes them on a card in the box. A short letter closes it.
 *
 * Kept from the tree look (v7): the palette (cool grey paper, graphite, a
 * silver highlight), Readex Pro throughout and the 12px corners.
 *
 * Why it is not its neighbours: Masa (`jewelry-luxe`) is a dark inset window
 * with ruled numbered cells; Tibr (`jewelry-warm`) the editorial hero on a
 * cordovan band; Zahra (`zahra`) a collage. Fadda is the only one on white
 * with the photo below the heading, the only category index and the only
 * terms list.
 *
 * - Colour. White paper, a grey `#e4e4e1` shelf, graphite `#1d1f22` for ink,
 *   buttons and the footer (white on it is 16:1), muted `#5d6066` (6.3:1 on
 *   white, 5.0:1 on the shelf), silver `#c9ccd2` for marks only.
 * - Type. Readex Pro for headings and text: one modern voice.
 * - Product stage. 1:1 contain on white: every ring shows whole.
 * - Motion. The kit's own reveals; no hover zoom.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const FADDA_KEY = "fadda";
export const RADIUS = 12;

export const THEME = {
  palette: ["#f2f2f0", "#e4e4e1", "#c9ccd2", "#1d1f22"],
  colors: {
    primary: "#1d1f22",
    secondary: "#e4e4e1",
    background: "#ffffff",
    foreground: "#1d1f22",
    muted: "#5d6066",
    border: "#d4d4d0",
    accent: "#c9ccd2",
  },
  fonts: { heading: "Readex Pro", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): the buy box on the shelf, thumbs beside, an outline button.
  productPage: {
    surface: "shelf",
    thumbs: "side",
    button: "outline",
    band: "paper",
    copy: { reviews: L("آراء المشترين", "Buyer reviews"), related: L("قطع تُلبس معها", "Pieces that stack with it") },
  },
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
