/**
 * Sizzle's tokens (`sizzle`, the fast food niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a menu board. The first screen is the menu itself in huge
 * Lalezar type, two small capsule photos set inside the line (a burger, a
 * wrap) and the menu's kinds as chips under it; then the kinds as a bento of
 * photo tiles with their names on them, the most ordered on square cards over
 * a cream band, how each kind is cooked in three photo columns, one kind's
 * row, the questions shoppers ask, the next best sellers and a red sign-up
 * banner. The one memorable thing is the menu headline with food inside it.
 *
 * Why it is not its neighbours in food: Loaf (`loaf`) is the oven photo
 * under a big word; Lahma (`lahma`) a red poster; Atara (`atara`) a split
 * panel. Sizzle is the minimal header with the brand footer, the only inline
 * type hero of the industry and the bento category tiles.
 *
 * Design system (the tree look's, kept): white paper, chilli red `#c8281e`
 * for buttons (white on it 5.6:1), ink `#1e1410`, a cream `#ffe3c4` shelf
 * (red on it 4.5:1), muted `#6a554a`, mustard `#ffb703` for marks only,
 * never text. Lalezar display type over Almarai, 16px corners. Products as
 * scenes on a 1:1 cover frame (food photos are plated). Motion: the kit's
 * own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const SIZZLE_KEY = "sizzle";
export const RADIUS = 16;

export const THEME = {
  palette: ["#fff7ee", "#ffe3c4", "#ffb703", "#c8281e"],
  colors: {
    primary: "#c8281e",
    secondary: "#ffe3c4",
    background: "#ffffff",
    foreground: "#1e1410",
    muted: "#6a554a",
    border: "#f0d6bb",
    accent: "#ffb703",
  },
  fonts: { heading: "Lalezar", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): the buy box on a card, reviews on the shelf.
  productPage: { surface: "card", thumbs: "bottom", band: "shelf", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("أضف إلى طلبك", "Add to your order") } },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
