/**
 * Mawja's tokens (`mawja`, the swimwear niche, a Liquid theme on the kit;
 * spec `docs/superpowers/specs/2026-12-16-five-more-niche-themes.md`,
 * "Mawja: swimwear").
 *
 * Concept: the North Coast at noon. White-washed walls, a sea-blue door and
 * hot sand. Burkinis, swimsuits, kids' swimwear and beach cover-ups are bought
 * for the summer trip, so the shop opens on the sea itself, bright and to the
 * screen edge beside the words, and
 * everything after it is calm and airy, like a white terrace by the water.
 * The one memorable thing is the sea: the first screen's photo, with no dark
 * scrim over it, drifts as you scroll. Garments are only shown as flat lays and beach still
 * lifes (the trade is a sensitive one: no bodies, mannequins or models).
 *
 * Why it is none of its fashion siblings: `fashion-luxe`, `vella`,
 * `streetwear`, `zay`, `fashion-bold`, `sports-luxe`, `sitara` and
 * `fashion-warm` are kit themes; `noura`, `dafa`, `mihna` and `jouri` are
 * hand-written. Mawja is the only fashion theme with the minimal header and
 * the columns footer, a split hero whose sea photo fills its half to the screen
 * edge with the words on the page colour (`sitara` sets an arch on the soft
 * colour, `fashion-warm` a rounded panel on it), the categories as a
 * rail of round tiles (Sitara's are ringed), plain cards on the sand band with
 * every packshot whole on a white square stage, generous 22px corners, and a
 * rounded display face, Lemonada, that no fashion theme uses.
 *
 * Design system (chosen with the frontend-design skill):
 * - Colour. Sea-salt page `#f2f6f7`; navy ink `#0b2540`; sea blue `#0a5c8c`
 *   for buttons, links, prices and the closing newsletter band (white on it
 *   7.2:1, sea blue on the page 6.6:1); the sand band `#ede3d1` behind the product grid; a cool line
 *   `#d3dee3`; muted slate `#3f5866` (6.9:1 on the page, 5.9:1 on sand); coral
 *   `#ff7a59` as the accent, which no kit section draws: it lives in the
 *   photos (the coral swimsuits and piping), never in text.
 * - Type. Lemonada headings, a breezy rounded display that no fashion theme
 *   uses, over Almarai, a plain and very readable sans for names and prices.
 *   No letter-spacing or uppercase.
 * - Shape. 22px corners: soft like pebbles and towels, on cards, tiles and
 *   buttons.
 * - Product stage. 1:1 contain on white: the packshots are square white flat
 *   lays, so every piece shows whole in the same white square, which stands
 *   out on the sand band.
 * - Motion. Level `cinematic` (F-148a): the sea photo drifts as you scroll
 *   (the signature); the beach photos unmask and drift; the rest blurs in.
 *   Nothing moves on the header, footer or forms, and reduced motion turns it
 *   all off.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const MAWJA_KEY = "mawja";
export const RADIUS = 22;

export const THEME = {
  palette: ["#f2f6f7", "#ede3d1", "#ff7a59", "#0a5c8c"],
  colors: {
    primary: "#0a5c8c",
    secondary: "#ede3d1",
    background: "#f2f6f7",
    foreground: "#0b2540",
    muted: "#3f5866",
    border: "#d3dee3",
    accent: "#ff7a59",
  },
  fonts: { heading: "Lemonada", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the buy box flat on the
  // page, the reviews on the sand band.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع أخرى للبحر", "More for the beach") },
  },
  // The library grids' card: no cart button, the name and price centred, more air.
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
