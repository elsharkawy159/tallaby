/**
 * Nazafa's tokens (`nazafa`, the home cleaning niche, a Liquid theme on the
 * kit; spec `docs/superpowers/specs/2026-12-16-five-more-niche-themes.md`,
 * "Nazafa: home cleaning").
 *
 * Concept: a sunny Saturday-morning clean. The shopper restocks detergent,
 * dish soap and floor cleaner, often in family sizes, and wants to find the
 * usual things fast and trust what they buy. So the shop is light, ordered
 * and fresh without feeling clinical. The one memorable thing is the
 * room-by-room slideshow: laundry, kitchen, floors, each slide a bright room
 * with its words on a mint panel. Everything after it is calm: square tiles,
 * centred cards on the white stage, and a quick restock list of the best
 * sellers beside a shelf photo, each row with its own cart button.
 *
 * Why it is none of its home siblings (Mafrash, Rokn, Zarea, Tanzim, Sakina,
 * Idda and the luxe furniture look): it takes the centred header with the
 * one-line footer (a pair no home theme uses), the only slideshow hero in
 * the home industry, a products-with-panel restock list no sibling has,
 * centred cards with category chips over them, Rubik headings (used until
 * now only in fashion) and an aqua, teal, mint and lemon palette.
 *
 * Design system (chosen with the frontend-design skill):
 * - Colour. Aqua-white page `#f7fbfb`; deep teal-black ink `#0f2e36`; deep
 *   teal `#0b6e79` for buttons, links and the cart count (white on it 6:1;
 *   5.7:1 on the page as text); a mint band `#dff3ec` for the slideshow
 *   panel and soft sections; muted teal-grey `#43626a` (6.3:1 on the page,
 *   5.7:1 on mint); a cool line `#cfe3e3`; lemon `#f4e04d` lives in the
 *   photos only (the kit sections never read `accent`).
 * - Type. Rubik headings, round and friendly, over Mada, a plain sans that
 *   keeps prices, sizes and rows easy to scan. No letter-spacing or
 *   uppercase on Arabic.
 * - Shape. 14px corners: soft like a plastic bottle's shoulder, never
 *   bubbly.
 * - Product stage. 1:1 contain on white: the packshots are square white
 *   studio photos, so every bottle stands whole on the same white stage.
 * - Motion. `refined`: photo sections unmask, the rest blurs in, the
 *   restock rows and the tiles rise in turn, the slideshow's words fade as it
 *   leaves. Nothing bounces; reduced motion is honoured by the platform.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const NAZAFA_KEY = "nazafa";
export const RADIUS = 14;

export const THEME = {
  palette: ["#f7fbfb", "#dff3ec", "#f4e04d", "#0b6e79"],
  colors: {
    primary: "#0b6e79",
    secondary: "#dff3ec",
    background: "#f7fbfb",
    foreground: "#0f2e36",
    muted: "#43626a",
    border: "#cfe3e3",
    accent: "#f4e04d",
  },
  fonts: { heading: "Rubik", body: "Mada" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the buy box on a card,
  // the reviews on the mint shelf.
  productPage: {
    thumbs: "bottom",
    surface: "card",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  // The library grids' card: a round cart icon beside the price, for an everyday shop.
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
