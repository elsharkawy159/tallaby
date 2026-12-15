/**
 * Toot's tokens (`kids-luxe`, the kids' books niche's template, a calm toy
 * boutique, a Liquid theme on the kit, F-146h).
 *
 * Concept: a quiet playroom. The first screen is a muted video of wooden toys
 * on a shelf behind centred words (its poster on a phone or with reduced
 * motion); then the kinds of play as square photos on coloured panels, the
 * most ordered toys on plain cards, the toy shelves beside the shop's words,
 * the next best sellers, what every product's page lists in hairline cells,
 * the wooden toys row and a ruled sign-up on the page. The one
 * memorable thing is the slow video of the shelf.
 *
 * Why it is not its neighbours: in books, Hekaya (`hekaya`) opens split on a
 * navy panel and Doodle (`doodle`) on a bento of tiles; in the kids niche
 * group, Farfoosh (`kids-bold`) opens on a collage and the pet accessories
 * template (`kids-warm`) split. Toot keeps the minimal header and the
 * one-line footer, which neither uses.
 *
 * Design system (the tree template's, kept): white paper, an oat shelf
 * `#ebe4d6`, deep olive `#2f3a2e` for ink and buttons (white on it 11.9:1), a
 * light clay `#cfae8a` for marks only, never text. El Messiri headings over
 * IBM Plex Sans Arabic, near-square 6px corners, a 1400px container. Motion:
 * the video and the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const KIDS_LUXE_KEY = "kids-luxe";
export const RADIUS = 6;

export const THEME = {
  palette: ["#f6f2ea", "#ebe4d6", "#2f3a2e", "#cfae8a"],
  colors: {
    primary: "#2f3a2e",
    secondary: "#ebe4d6",
    background: "#ffffff",
    foreground: "#22261f",
    muted: "#66675c",
    border: "#dcd5c6",
    accent: "#cfae8a",
  },
  fonts: { heading: "El Messiri", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1400,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs under the photo, reviews on the paper.
  productPage: { thumbs: "bottom", surface: "flat", band: "paper", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("ألعاب قد تعجبك", "Toys you may like") } },
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
