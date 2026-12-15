/**
 * Volt's tokens (`volt`, the phone cases niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a quick-buy counter for phone gear. The first screen is a bento
 * of tiles: the words on the page, one tall photo, the store's first
 * featured product with its price, and a short note on the electric blue;
 * then the categories as round rings, the most ordered pieces on framed cards with
 * category chips over them, a two-tone banner on the brand colour, the kinds
 * explained on square icon cards, and a sign-up strip. The one memorable
 * thing is the product tile in the first screen, ready to tap.
 *
 * Why it is not its neighbours in mobile accessories: Kabl (`kabl`) opens on
 * a search hero over a pale steel page; Wasla (`wasla`) is a square-cut
 * black-and-white panel slideshow. Volt keeps the bar header with a
 * categories menu, the bento hero, ring tiles and framed cards.
 *
 * Design system (the tree look's, kept): white paper, navy ink `#0d1631`, an
 * electric blue `#2d5bff` for buttons (white on it 5.1:1), a cool `#eef1f8`
 * shelf, muted `#4f5873` (7.3:1 on white, 6.5:1 on the shelf), a lime
 * `#c6ff3d` for marks only, never text. Alexandria throughout (bold display,
 * plain body), 14px corners. The products sit whole on a square white stage.
 * Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const VOLT_KEY = "volt";
export const RADIUS = 14;

export const THEME = {
  palette: ["#ffffff", "#c6ff3d", "#2d5bff", "#0d1631"],
  colors: {
    primary: "#2d5bff",
    secondary: "#eef1f8",
    background: "#ffffff",
    foreground: "#0d1631",
    muted: "#4f5873",
    border: "#dde2ee",
    accent: "#c6ff3d",
  },
  fonts: { heading: "Alexandria", body: "Alexandria" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the brand band.
  productPage: { thumbs: "bottom", band: "brand", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") } },
  card: "compact",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
