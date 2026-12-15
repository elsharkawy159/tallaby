/**
 * Garage's tokens (`garage`, the car accessories niche, a Liquid theme on the
 * kit, F-146h).
 *
 * Concept: a workshop poster. The first screen is the season's poster on the
 * near-black band: a top line, a wide photo of a workshop and a yellow round
 * sticker on its edge; the aisles follow as square photo tiles with their
 * names on tags and big numbers, then the drivers' picks on framed cards with
 * category chips, four ruled checks before you order, one aisle's row, the
 * kinds of product in huge moving type, more of the shop and a sign-up beside
 * the shelf. The one memorable thing is the sticker on the poster.
 *
 * Why it is not its auto neighbours: Moto (`moto`) opens on a split helmet
 * photo, Kawetch (`tyre`) on a size search over a tyre photo, Garagy
 * (`garagy`) on an indigo panel, Zeina (`zeina`) on a bento, Kahraba
 * (`kahraba`) on big type beside a charging port. Garage is the only poster,
 * the only numbered tiles and the only moving words in the industry.
 *
 * Design system (the tree template's palette and type, kept): white paper, a
 * concrete `#e4e4e0` shelf, near-black `#121417` buttons and bands (white on
 * it 18:1), muted `#585c63` (6.7:1 on white, 5.3:1 on the shelf), signal
 * yellow `#f2b705` for the sticker and marks only. Changa throughout, tight
 * 4px corners. The photos are scenes, so the product stage is a 1:1 cover.
 * Motion: the kit's own reveals and the moving words.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const GARAGE_KEY = "garage";
export const RADIUS = 4;

export const THEME = {
  palette: ["#f2f2f0", "#e4e4e0", "#f2b705", "#121417"],
  colors: {
    primary: "#121417",
    secondary: "#e4e4e0",
    background: "#ffffff",
    foreground: "#121417",
    muted: "#585c63",
    border: "#d8d8d3",
    accent: "#f2b705",
  },
  fonts: { heading: "Changa", body: "Changa" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo on a card, the black band.
  productPage: {
    surface: "card",
    thumbs: "side",
    headingCase: "upper",
    band: "brand",
    copy: { reviews: L("آراء السائقين", "What drivers say"), related: L("إضافات أخرى لسيارتك", "More small upgrades") },
  },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
