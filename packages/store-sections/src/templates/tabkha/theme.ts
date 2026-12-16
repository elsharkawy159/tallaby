/**
 * Tabkha's tokens (`tabkha`, the homemade food niche `homemade-food`, a Liquid
 * theme on the kit; ROADMAP F-148i, spec
 * `docs/superpowers/specs/2026-12-16-three-new-niche-themes.md` "Tabkha").
 *
 * Concept: the family table on a Friday. A home cook sells trays of mahshi,
 * béchamel and molokhia to neighbours and offices, ordered a day ahead; the
 * shopper wants to know what is cooking, how big a tray is and how to order
 * in time. The first screen is the spread itself: a collage of dishes seen
 * from above beside the words. Everything after it is quiet and plain-spoken:
 * the categories read like a menu (ruled index rows), the dishes sit on
 * centred cards, "how to order" is a real numbered sequence on a vine-leaf
 * band under a photo of the table, the kitchen story is photo-led. The one
 * memorable thing is the hero spread.
 *
 * Why it is none of its food siblings: Loaf is the bakery counter (minimal
 * header, one-line footer, a full-bleed oven photo, photo tiles, framed
 * cards, crust brown); Sizzle, Lahma and Atara set big editorial type or a
 * centred header; Khodar and Souq are market shelves (bar header with line or
 * columns footer, full or slideshow hero). Tabkha takes the bar header with
 * the brand footer (a pair no food theme has), the mosaic collage hero, the
 * categories as a menu index, centred cards on the white product stage, and
 * a green and tomato palette with a rounded hand-made display face.
 *
 * Design system (chosen with the frontend-design skill; pass 2 moved it off
 * the brief's cream and terracotta, the generic default):
 * - Colour. Rice white page `#fffbf4`, dark tea ink `#2a2116`, molokhia green
 *   `#3f5a2a` for buttons, links, the step numbers and the cart count (white
 *   on it 7.6:1), a pale vine-leaf band `#e9eedb` for the alt sections and
 *   soft panels, muted brown `#5d5242` (≥ 6:1 on the page and the band), a
 *   saffron-tinted hairline `#e9d7b2`, and tomato `#c8402a` as the accent:
 *   marks only (badges), never body text. Saffron `#e8a23a` is a swatch and
 *   lives in the photos (napkins, vermicelli), not in the type.
 * - Type. Marhey headings, rounded, warm and hand-made (no other template
 *   sets it), over Mada, plain and very readable for prices and steps. No
 *   letter-spacing or uppercase.
 * - Shape. 18px corners: soft like a tray's rim, not as round as Loaf's 28.
 * - Product stage. 1:1 contain on white: the dishes are packshots on white,
 *   seen from the same 45° angle, so every tray, pot and jar shares a frame.
 * - Motion. `motionLevel: "refined"` (index.ts): the dishes unmask (curtain),
 *   headings and lines blur in, the story's photo drifts (parallax); the hero
 *   is on screen at first paint. Reduced motion honoured by the platform.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const TABKHA_KEY = "tabkha";
export const RADIUS = 18;

export const THEME = {
  palette: ["#fffbf4", "#3f5a2a", "#c8402a", "#e8a23a", "#e9eedb"],
  colors: {
    primary: "#3f5a2a",
    secondary: "#e9eedb",
    background: "#fffbf4",
    foreground: "#2a2116",
    muted: "#5d5242",
    border: "#e9d7b2",
    accent: "#c8402a",
  },
  fonts: { heading: "Marhey", body: "Mada" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the buy box on a
  // vine-leaf shelf, the reviews on the soft band.
  productPage: {
    thumbs: "bottom",
    surface: "shelf",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("أطباق أخرى", "More dishes") },
  },
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
