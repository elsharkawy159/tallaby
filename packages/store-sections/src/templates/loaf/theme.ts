/**
 * Loaf's tokens (`loaf`, the bakery niche, a Liquid theme on the kit, plan task 10).
 *
 * Concept: the bakery counter at opening time. The first screen is the oven
 * itself, a full-bleed photo with one big word (the trade) set over it; after
 * it everything is warm, round and generous: big rounded photo tiles with
 * their names on a flour-white tag, products on big rounded paper cards, a
 * butter-coloured band that says how to order, and a crust-brown button.
 * The one memorable thing is the hero's big word on the oven's light.
 *
 * Why it is neither Hareer (`fashion-luxe`) nor Pure (`pure`): Hareer is a
 * couture lookbook (centred header, brand footer, editorial hero with a
 * framed photo, plain cards, square corners, plum and a book-hand serif);
 * Pure is a calm shelf (bar header, columns footer, split hero, round
 * category tiles, sage shelf cards, 20px corners). Loaf takes the remaining
 * kit parts: the minimal header (the menu behind a labelled button), the
 * one-line footer, the full-bleed hero under a scrim, category tiles with
 * the name on the photo, framed cards, 28px corners, a rounded display face
 * and a flour, crust and butter palette.
 *
 * Design system (chosen with the frontend-design skill):
 * - Colour. Flour paper `#fff8ee`, crust brown `#6b3a1e` for buttons, the
 *   step numbers and the cart count (white on it 9.3:1), dark crust ink
 *   `#2e1d12`, a butter band `#f6e6cc` for the how-to-order band and soft
 *   panels, muted crumb brown `#6d5543` (6.6:1 on the paper, 5.6:1 on the
 *   band), a wheat hairline `#ead6b8` and a golden butter accent `#e8a83a`
 *   for marks only, never text. Warm on purpose: the brief asks for flour,
 *   crust and butter, and the photos are lit by the oven.
 * - Type. Baloo Bhaijaan 2 headings, an approved rounded face that reads as
 *   friendly and generous at the hero's size (Hareer sets Noto Naskh Arabic,
 *   Pure El Messiri), over Tajawal, a plain, very readable sans for body
 *   text, prices and buttons. No letter-spacing or uppercase.
 * - Shape. 28px corners on photos, tiles and cards: big, soft and round,
 *   like a loaf; the 44px buttons read as pills.
 * - Product stage. 4:5 cover for the theme's own photos (they are scenes);
 *   the bakery pack replaces it with 1:1 contain on white, which the framed
 *   card draws as a white stage inside its paper card.
 * - Motion. The kit's own: the hero's words rise once on load, the category
 *   tiles rise in turn; nothing else moves. Reduced motion honoured.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const LOAF_KEY = "loaf";
export const RADIUS = 28;

export const THEME = {
  palette: ["#fff8ee", "#f6e6cc", "#e8a83a", "#6b3a1e"],
  colors: {
    primary: "#6b3a1e",
    secondary: "#f6e6cc",
    background: "#fff8ee",
    foreground: "#2e1d12",
    muted: "#6d5543",
    border: "#ead6b8",
    accent: "#e8a83a",
  },
  fonts: { heading: "Baloo Bhaijaan 2", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, the buy box on a card,
  // the reviews on a crust-brown band.
  productPage: {
    thumbs: "side",
    surface: "card",
    band: "brand",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
