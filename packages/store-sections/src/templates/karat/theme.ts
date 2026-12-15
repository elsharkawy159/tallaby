/**
 * Karat's tokens (`karat`, the glasses niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: an optician's shop window as a poster. The first screen is a
 * wide photo of the frames with the heading set huge under it in Lalezar and
 * a round price sticker on the photo's edge; the categories follow as a row
 * of round lenses; then a photo wall of frames on coloured paper, and the
 * section of its own, the four numbers a buyer checks before choosing a frame
 * (lens width, bridge, arm length, lens), on the plum band.
 *
 * Kept from the tree look (v6): the palette, Lalezar over Tajawal and the
 * 18px round corners.
 *
 * Why it is not its neighbours: Masa (`jewelry-luxe`) is a dark inset window
 * and ruled cells; Saat (`saat`) a midnight split beside a watch; Kholkhal
 * (`kholkhal`) a lilac shelf with an arched photo. Karat is the poster, the
 * round category lenses, the framed paper cards and the photo wall.
 *
 * - Colour. White paper, a peach `#f7e6da` shelf, plum ink `#2a1e2c` for
 *   text, buttons and bands (white on it is 16:1), muted `#6a5a6b` (6.1:1 on
 *   white, 5.0:1 on the shelf), mustard `#e2b450` for marks only.
 * - Type. Lalezar, a heavy display face, for headings; Tajawal for text.
 * - Product stage. 1:1 contain on white: every frame shows whole.
 * - Motion. The kit's own reveals; no hover zoom.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const KARAT_KEY = "karat";
export const RADIUS = 18;

export const THEME = {
  palette: ["#fff8f2", "#f7e6da", "#e2b450", "#2a1e2c"],
  colors: {
    primary: "#2a1e2c",
    secondary: "#f7e6da",
    background: "#ffffff",
    foreground: "#2a1e2c",
    muted: "#6a5a6b",
    border: "#efdccd",
    accent: "#e2b450",
  },
  fonts: { heading: "Lalezar", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): the buy box on a card, reviews on the brand band.
  productPage: {
    surface: "card",
    thumbs: "bottom",
    band: "brand",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
