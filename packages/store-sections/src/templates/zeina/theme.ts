/**
 * Zeina's tokens (`zeina`, the car interior niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: the inside of a car styled like a small room. The first screen is
 * a bento: the words in one tile, violet ambient light around a gear lever in
 * another, the featured cover in a third and a small note on the violet; the
 * three areas follow as round photos in rings, then the most ordered pieces
 * with their names over the photo, the shop's story on the violet two-tone
 * band, the covers as a row, four promises, more of the shop and a big
 * sign-up. The one memorable thing is the bento, a dashboard of tiles.
 *
 * Why it is not its auto neighbours: Garage (`garage`) is a poster, Moto
 * (`moto`) a helmet beside the words, Kawetch (`tyre`) a size search, Garagy
 * (`garagy`) an indigo panel, Kahraba (`kahraba`) big type. Zeina is the only
 * bento hero, the only ringed categories and the only overlay cards.
 *
 * Design system (the tree template's palette and type, kept): white paper, a
 * warm `#efe9e3` shelf, deep violet `#7c3aed` buttons and bands (white on it
 * 5.7:1), ink `#24201d`, muted `#625a54` (6.8:1 on white, 5.6:1 on the
 * shelf), soft pink `#f0abfc` for marks only. Tajawal throughout, rounded
 * 16px corners. The photos are scenes, so the product stage is a 4:5 cover
 * (the covers and seats are tall). Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const ZEINA_KEY = "zeina";
export const RADIUS = 16;

export const THEME = {
  palette: ["#faf8f6", "#efe9e3", "#f0abfc", "#7c3aed"],
  colors: {
    primary: "#7c3aed",
    secondary: "#efe9e3",
    background: "#ffffff",
    foreground: "#24201d",
    muted: "#625a54",
    border: "#e2d9d0",
    accent: "#f0abfc",
  },
  fonts: { heading: "Tajawal", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the gallery at the end, on the shelf.
  productPage: {
    surface: "shelf",
    thumbs: "bottom",
    gallery: "end",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("منتجات أخرى لداخل السيارة", "More for the interior") },
  },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
