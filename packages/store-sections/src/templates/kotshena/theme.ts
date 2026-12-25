/**
 * Kotshena's tokens (`kotshena`, the template of the `digital-games` niche, a
 * Liquid theme on the kit). The name is «كوتشينة», a pack of playing cards: a
 * word that is never a word of the copy.
 *
 * Concept: a card table. The shop sells files, not boxes: question and
 * challenge games for couples, friends and families, printables, planners and
 * e-books, bought online and opened on a phone. There is nothing to
 * photograph, so the page is drawn like the product itself: playing cards with
 * a thick ink outline on flat, bright card-back colours.
 *
 * - Colour: burgundy `#5c1a22` (primary: the hero table, buttons, prices, the
 *   footer; white on it 13:1), blush `#fdf2f3` (page), rose `#f8dadf` (shelf),
 *   ink `#160d0f` (every outline), `#684148` (muted) and mustard `#f7bd3f`
 *   (accent: the deck's ground and one card back, always under ink text). The
 *   demo covers add sky, mint and red card backs.
 * - Type: Lalezar for headings, fat and rounded like the lettering on a game
 *   box, in Arabic and Latin; Readex Pro for body and prices.
 * - Shape: 18px corners, a card's.
 * - Layout: the hero deals one question card over two card backs
 *   (`sections/hero.ts`); then who is playing, the newest games, THE DECK
 *   (`sections/deck.ts`, the signature: cards the shopper turns over to read a
 *   question), printables, how the file arrives, more files, the newsletter.
 * - Product covers sit whole on a square burgundy stage: a landscape or
 *   portrait cover shows complete, as on a card table.
 *
 * Motion: `refined` (index.ts); the deck's cards turn when tapped (CSS on
 * `<details>`, off with reduced motion). No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const KOTSHENA_KEY = "kotshena";
export const RADIUS = 18;

export const THEME = {
  palette: ["#5c1a22", "#f7bd3f", "#f8dadf", "#fdf2f3"],
  colors: {
    primary: "#5c1a22",
    secondary: "#f8dadf",
    background: "#fdf2f3",
    foreground: "#160d0f",
    muted: "#684148",
    border: "#e9c3ca",
    accent: "#f7bd3f",
  },
  fonts: { heading: "Lalezar", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  // A digital cover comes in any shape: whole, on the card table.
  productStage: { ratio: "1:1", fit: "contain", background: "#5c1a22", padding: 0 },
  motion: { reveal: true, hoverZoom: false },
  productPage: {
    thumbs: "side",
    surface: "shelf",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
