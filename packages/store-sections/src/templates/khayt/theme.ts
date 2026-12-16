/**
 * Khayt's tokens (`khayt`, the fabrics and sewing supplies niche
 * `fabrics-sewing`, a Liquid theme on the kit; ROADMAP F-148i, spec
 * `docs/superpowers/specs/2026-12-16-five-more-niche-themes.md`, "Khayt:
 * fabrics and sewing").
 *
 * Concept: the pattern book. A fabric shop sells cotton, linen, chiffon,
 * satin and lining (by the metre or by the piece, as each product page says)
 * with the threads, zips, buttons and tools to sew them, to home sewers and
 * tailors. The shopper comes to compare materials and colours, then to know
 * how to order a length of fabric. The one memorable thing is the first
 * screen: a collage of a tailor's table and a board of pinned swatches beside
 * the words, like the first page of a swatch book. Everything after it is
 * quiet and orderly: the categories as large serif names on ruled lines (an
 * index of materials), the newest fabrics on cards whose names sit on the
 * photo, a numbered "how to order fabric" band (a real sequence) on lavender
 * under the cutting table, the shop's story beside its counter.
 *
 * Why it is none of its handmade siblings: Fokhar (ceramics) owns the mosaic
 * bento hero with framed cards, the minimal header and the brand footer;
 * Gifts Warm the centred header and columns footer, a split hero on a panel
 * and shelf cards; Gifts Luxe the bar header with the line footer, a video
 * hero and plain cards; Tawla the bar header with the brand footer, an
 * editorial hero and centred cards; Yasmin is hand-written Liquid. Khayt takes
 * the bar header with the columns footer (a pair no handmade theme uses), the
 * mosaic `collage` hero (no handmade theme has it), the categories as a
 * `collectionList` of huge names (no handmade theme lists them), `overlay`
 * cards (no handmade theme draws them), an indigo and lavender palette and an
 * editorial Naskh display face. (The spec named the `bento` mosaic, but Fokhar
 * already has it: a second bento would be the same hero in other colours, and
 * the collage's three captioned photos are closer to a pinned swatch page.)
 *
 * Design system (chosen with the frontend-design skill; pass 2 kept the warm
 * white page but gave it indigo and lavender, never cream and clay):
 * - Colour. Warm white page `#faf8f5`; indigo ink `#1e1b2e`; tailor's-chalk
 *   blue `#2e3a87` for buttons, links, the step numbers and the cart count
 *   (white on it 10.1:1); a lavender band `#e8e4f1` for the steps and soft
 *   panels; muted violet-grey `#56516b` (≥ 6:1 on the page and the band); a
 *   lavender hairline `#dcd7e6`; pin red `#d64545` as the accent, for marks
 *   only, never text (4.1:1 on the page), and the kit draws no accent anyway.
 * - Type. Markazi Text headings, an editorial Naskh serif with a book's
 *   calm (no handmade theme sets it), over Almarai, plain and very readable
 *   for prices, names and steps. No letter-spacing or uppercase.
 * - Shape. 4px corners: crisp like a cut edge and a folded swatch.
 * - Product stage. 1:1 contain on white: the packshots are square white
 *   studio photos (folded stacks, bolts, spools and tools from one angle), so
 *   every product shares a frame.
 * - Motion. `motionLevel: "refined"` (index.ts): photo sections unmask
 *   (curtain), headings and lines blur in, the cutting table and the story
 *   photo drift a little on scroll; the hero is on screen at first paint.
 *   Reduced motion is honoured by the platform.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const KHAYT_KEY = "khayt";
export const RADIUS = 4;

export const THEME = {
  palette: ["#faf8f5", "#e8e4f1", "#2e3a87", "#1e1b2e", "#d64545"],
  colors: {
    primary: "#2e3a87",
    secondary: "#e8e4f1",
    background: "#faf8f5",
    foreground: "#1e1b2e",
    muted: "#56516b",
    border: "#dcd7e6",
    accent: "#d64545",
  },
  fonts: { heading: "Markazi Text", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1240,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo (several views of a
  // fabric), the buy box flat on the page, the reviews on the lavender band.
  productPage: {
    thumbs: "side",
    surface: "flat",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  // The library grids' card: the editorial card, quiet type under a clean photo.
  card: "editorial",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
