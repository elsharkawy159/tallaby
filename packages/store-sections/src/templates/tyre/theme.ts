/**
 * Kawetch's tokens (`tyre`, the tyres and batteries niche, a Liquid theme on
 * the kit, F-146h).
 *
 * Concept: a tyre centre's counter. The first screen asks for your tyre size
 * over a photo of stacked tyres, with a search box right there; the
 * categories follow as a swipe row of wide photo tiles, then the most ordered
 * products on centred cards, four numbered steps to find your size on the
 * grey shelf, the tyres as a row, a help note for anyone who still is not
 * sure, more of the shop and a sign-up beside the shelf. The one memorable
 * thing is the search on the photo: the size is the first thing you type.
 *
 * Why it is not its auto neighbours: Garage (`garage`) is a poster, Moto
 * (`moto`) a helmet beside the words, Garagy (`garagy`) an indigo panel,
 * Zeina (`zeina`) a bento, Kahraba (`kahraba`) big type. Kawetch is the only
 * search hero and the only size steps in the industry.
 *
 * Design system (the tree template's palette and type, its amber darkened to
 * burnt amber for contrast): white paper, a light grey `#ececec` shelf, burnt
 * amber `#a14a07` buttons (white on it 6.0:1, 5.1:1 on the shelf; the tree's
 * `#f59e0b` gave white 2.1:1), ink `#141414`, muted `#555555` (7.5:1 on white,
 * 6.3:1 on the shelf), pale amber `#fde68a` for marks only. Changa headings
 * over Cairo, tight 6px corners. The photos are scenes, so the product stage
 * is a 1:1 cover. Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const TYRE_KEY = "tyre";
export const RADIUS = 6;

export const THEME = {
  palette: ["#f4f4f4", "#ececec", "#fde68a", "#a14a07"],
  colors: {
    primary: "#a14a07",
    secondary: "#ececec",
    background: "#ffffff",
    foreground: "#141414",
    muted: "#555555",
    border: "#d1d1d1",
    accent: "#fde68a",
  },
  fonts: { heading: "Changa", body: "Cairo" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on the shelf.
  productPage: {
    thumbs: "side",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("إضافات لسيارتك", "Add-ons for your car") },
  },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
