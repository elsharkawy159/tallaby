/**
 * Safi's tokens (`safi`, the water filters niche `water-filters`, a Liquid
 * theme on the kit; ROADMAP F-148i, spec
 * `docs/superpowers/specs/2026-12-16-five-more-niche-themes.md` "Safi").
 *
 * Concept: clear water, precise and calm. A shop of filter jugs, tap and
 * shower filters, under-sink systems and spare cartridges: the shopper comes
 * for a filter for the kitchen or for the right spare part, and wants to see
 * plainly what each product is. The one memorable thing is the stillness of
 * the first photo: a single glass of water at a sunny window, in a rounded
 * panel on a pale water-blue band beside the words. Everything after it is
 * exact and quiet: the categories as a grid of tall photos, the products on plain
 * cards with quick links to the categories, a wide counter photo, the spare
 * cartridges on their own row, the shop's shelves, the promises and a light
 * newsletter. No health, purity or performance claim anywhere (copy: demo.ts).
 *
 * Why it is none of its kitchen siblings: Matbakh is the bar header with the
 * columns footer and a full-bleed search hero; Sufra the centred header with
 * the columns footer and a split hero on the brand colour edge to edge; Qahwa
 * the minimal header with the brand footer and a poster hero; Beity the bar
 * header with the line footer and a slideshow. Safi takes the minimal header
 * with the one-line footer (a pair no kitchen theme has), the split hero in a
 * rounded panel on the soft band with the photo at the end, plain cards with
 * underlined category links, IBM Plex Sans Arabic (no kitchen theme sets it)
 * and a cool water-blue palette where the others are warm.
 *
 * Design system (chosen with the frontend-design skill):
 * - Colour. Pale sky page `#f5f9fc`, deep navy ink `#0e1b2b`, deep water blue
 *   `#0f5fa8` for buttons, links and the cart count (white on it 6.5:1), a
 *   pale water-blue band `#e3eef6` for the soft sections and the hero panel,
 *   slate `#4a5b6e` for secondary text (≥ 6:1 on the page and the band), a cool
 *   hairline `#d2dee8`, and aqua `#3bc2e0` as the accent: a swatch only (kit
 *   sections never read the accent), the glint lives in the photos.
 * - Type. IBM Plex Sans Arabic for headings and body: engineered and exact,
 *   like a spec sheet, and very readable for prices and part names. No
 *   letter-spacing or uppercase.
 * - Shape. 8px corners: precise, neither sharp nor soft.
 * - Product stage. 1:1 contain on white: the packshots are square white
 *   studio photos from one shoot, so every jug, housing and cartridge sits
 *   whole on the same white stage.
 * - Motion. `motionLevel: "calm"` (index.ts): every section rises once into
 *   view, nothing moves on scroll, like still water. Reduced motion honoured
 *   by the platform.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const SAFI_KEY = "safi";
export const RADIUS = 8;

export const THEME = {
  palette: ["#f5f9fc", "#e3eef6", "#3bc2e0", "#0f5fa8", "#0e1b2b"],
  colors: {
    primary: "#0f5fa8",
    secondary: "#e3eef6",
    background: "#f5f9fc",
    foreground: "#0e1b2b",
    muted: "#4a5b6e",
    border: "#d2dee8",
    accent: "#3bc2e0",
  },
  fonts: { heading: "IBM Plex Sans Arabic", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1240,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the buy box flat on the
  // page, the reviews on the pale water-blue band.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("منتجات وقطع غيار أخرى", "More products and spare parts") },
  },
  // The library grids' card: no cart button, the name and price centred, more air. No kitchen theme draws it.
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
