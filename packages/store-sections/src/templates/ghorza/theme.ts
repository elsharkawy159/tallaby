/**
 * Ghorza's tokens (`ghorza`, the men's shoes niche, a Liquid theme on the kit).
 *
 * Concept: a men's shoe shop with a polished counter. The first screen is the
 * shoe itself on an espresso stage beside the copy, a price tag over its
 * corner and the size range under the words (the split hero as a product
 * stage); then the types on tall tiles that fade into their names, the shelf
 * on framed paper cards, the leather story with three ticked points, a
 * spotlight photo, the range with its starting prices, and an espresso
 * sign-up strip. The one memorable thing is the price tag on the dark stage.
 *
 * Why it is not its neighbours in shoes & bags: Shanta opens on a big
 * editorial heading, Kasr on a shoe-box ticket, Tasfya on a pool poster,
 * Nabd on a bento of tiles, Safar on a full-bleed photo with a search box.
 * Ghorza takes the split hero on the brand colour, the centred header with
 * the brand footer, framed cards and 2px corners.
 *
 * Design system (the tree look's palette and type, kept): white paper, a
 * cool steel grey `#eceef0` for bands, an espresso leather brown `#3a2419`
 * for buttons and the stage (white on it 15:1), ink `#1b1714`, muted
 * `#5c6166` (6:1 on white, 5.2:1 on steel), a pale shoe-horn steel
 * `#c5d0da` for marks only. Noto Kufi Arabic headings (square and stamped,
 * like the mark on a heel) over Tajawal. 2px corners. The pack's square
 * packshots sit whole on a white 1:1 stage. Motion: the kit's own reveals.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const GHORZA_KEY = "ghorza";
export const RADIUS = 2;

export const THEME = {
  palette: ["#ffffff", "#eceef0", "#c5d0da", "#3a2419"],
  colors: {
    primary: "#3a2419",
    secondary: "#eceef0",
    background: "#ffffff",
    foreground: "#1b1714",
    muted: "#5c6166",
    border: "#d9dde1",
    accent: "#c5d0da",
  },
  fonts: { heading: "Noto Kufi Arabic", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs beside the photo, an outline button.
  productPage: {
    surface: "flat",
    thumbs: "side",
    button: "outline",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("تتناسق معها", "Goes well with") },
  },
  card: "editorial",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
