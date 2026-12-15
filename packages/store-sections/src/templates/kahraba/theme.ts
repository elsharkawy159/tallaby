/**
 * Kahraba's tokens (`kahraba`, the EV charging niche, a Liquid theme on the
 * kit, F-146h).
 *
 * Concept: a quiet home-charging studio. The first screen is type-led: a big
 * line beside a photo of a cable plugged into a white car; the categories
 * follow as tall photo tiles with their names fading in at the bottom, then
 * the charging products as a row, four numbered steps to plan a home
 * charger, the most ordered products on square cards with category links,
 * common questions in two columns, more of the shop and a sign-up stack in
 * ruled lines. The one memorable thing is the steps band: charging starts
 * with a plan, not a product.
 *
 * Why it is not its auto neighbours: Garage (`garage`) is a poster, Moto
 * (`moto`) a helmet photo, Kawetch (`tyre`) a size search, Garagy (`garagy`)
 * an indigo panel, Zeina (`zeina`) a bento. Kahraba is the only type-led hero
 * and the only planning steps before its main grid.
 *
 * Design system (the tree template's palette and type, its cyan darkened to a
 * deep teal for contrast): white paper, a cool `#e3ecf2` shelf, deep teal
 * `#0b6e8a` buttons (white on it 5.8:1, 4.9:1 on the shelf; the tree's
 * `#0891b2` gave white 3.7:1), ink `#0b1b26`, muted `#4b5d6a` (6.8:1 on
 * white, 5.7:1 on the shelf), pale cyan `#a5f3fc` for marks only. Readex Pro
 * throughout, 14px corners. The photos are scenes, so the product stage is a
 * 1:1 cover. Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const KAHRABA_KEY = "kahraba";
export const RADIUS = 14;

export const THEME = {
  palette: ["#f5f8fa", "#e3ecf2", "#a5f3fc", "#0b6e8a"],
  colors: {
    primary: "#0b6e8a",
    secondary: "#e3ecf2",
    background: "#ffffff",
    foreground: "#0b1b26",
    muted: "#4b5d6a",
    border: "#cfdde8",
    accent: "#a5f3fc",
  },
  fonts: { heading: "Readex Pro", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on the shelf.
  productPage: {
    thumbs: "side",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("إكسسوارات للسيارة", "Accessories for the car") },
  },
  card: "classic",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
