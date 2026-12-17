/**
 * Ghasool's tokens (`ghasool`, an alternate template of the `skincare` niche
 * for its natural side, a Liquid theme on the kit; ROADMAP F-148i, spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.4 and §3).
 *
 * Concept: the soap maker's curing room. Nine of our beauty stores sell
 * natural oils, soap bars and scrubs, eight sell body care: small makers, often
 * one line, whose shoppers ask two things before they buy: what is it made of,
 * and where do I find it. The theme answers in that order: the bars on their
 * drying rack, the kinds of product, the newest pieces, then the ingredients
 * pressed like a soap stamp, each leading to the category it is in.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, five tokens from the curing room: charcoal plum `#4b3a54` (primary:
 *   lavender and charcoal soap, the seal rings, the "how it is made" band,
 *   buttons; white on it 10.3:1), aubergine ink `#2a2230`, kaolin grey
 *   `#efedea` (page: a cool clay-white wall, not warm cream), rose clay
 *   `#ead8cf` (shelf: the soap-bar tiles, the product shelves and soft bands),
 *   heather grey `#5f5464` (muted, 6.1:1 on the page, 5.2:1 on rose clay).
 *   Olive-oil gold `#c7a24c` is the accent: only the hero's round seal (ink on
 *   it 6.4:1). Packshots stand on white, one square stage.
 * - Type: Cairo for headings, set heavy (800): its squared, kufi-born
 *   letters read like the ones pressed into a bar of soap; Noto Sans Arabic
 *   for body and prices, calm and quick to read on a phone. No letter-spacing
 *   or uppercase.
 * - Shape: 8px corners (a bar's softened edge; the ingredient tiles round it
 *   to 20px). Container 1280.
 * - Layout (phone first, then a computer):
 *
 *     ┌─ bath and body ───────────────────────┐   1 hero: editorial `poster`, on the page: a pill
 *     │ ┌────── bars on the drying rack ────┐ │     line, the wide photo with a gold seal on its
 *     │ └───────────────────────(seal)──────┘ │     edge (oils / SOAP / scrubs), then the huge Cairo
 *     │ SOAP, OILS AND SCRUBS     line [Shop] │     title beside the line and the button
 *     │ ▭▭▭ soap   ▭▭▭▭ oils  (plum panels)   │   2 categories: tinted panels, uneven widths
 *     │ new in: ▢ ▢ ▢ ▢ (white on rose clay)  │   3 the newest four, shelf cards, square photo
 *     │ ( ) ( ) ( ) ( ) ( )  ingredient press │   4 INGREDIENT PRESS (the signature): rose-clay
 *     │ olive shea seed rose clay → category  │     bars, each a round stamped photo, its name, the
 *     │ ▓ 1 cut ── 2 cure ── 3 wrap  (plum) ▓ │     seller's line and the category it opens; then
 *     │ clay masks row (library, 3 across)    │     how a bar is made, three steps on the plum band
 *     │ ══ wide rack photo ══ [card over it]  │   5 one category in a row
 *     │ more new in (library grid, 4)         │   6 banner: the card over the wide photo
 *     │ newsletter strip on a rose-clay card  │   7 the next four newest
 *     └───────────────────────────────────────┘   8 newsletter, then the stamp footer
 *   Headings start-aligned (a workshop's shelf labels, not a poster), the
 *   press centres each tile's words under its stamp.
 * - The one signature moment: the ingredient press (`sections/press.ts`), a
 *   bespoke section: up to five round "stamped" photos on soap-bar tiles,
 *   each with the seller's own line, tile N opening the store's Nth category
 *   (a category list in settings, its name shown from the store),
 *   then an optional three-step "how a bar is made" strip, numbered because
 *   it is a sequence. Every word is the seller's; nothing claims an effect.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The page began as a warm cream `#f5f1ea` next to a terracotta clay
 *   accent, the AI default for anything "natural"; it is now a cool kaolin
 *   grey with a plum primary, and the clay is the soft rose of the bars.
 * - The first primary was an olive green, the hue of Pure and Sage (the
 *   niche's primary and the oils theme); the olive is now only the seal's
 *   gold, and the primary moved to the charcoal plum of lavender and
 *   charcoal soap.
 * - The press began as a grid of square photo tiles, a second category grid;
 *   round stamped photos on soap-bar tiles, with the category's own name on a
 *   pill, read as ingredients, not as more categories.
 * - The footer began as the kit's line footer; that pair (centred header,
 *   line footer) is Anbar's, and every kit pair is taken in beauty, so the
 *   page now closes on its own stamp footer: the store's name pressed into a
 *   plum bar of soap on the rose clay (`sections/footer.ts`). The type moved
 *   from Noto Kufi over IBM Plex (Anbar's pair) to Cairo over Noto Sans.
 * - No eyebrows over every heading, no middle-dot meta strings, no arrows on
 *   buttons; numbers only on the steps, which are a sequence.
 *
 * Why it is none of the beauty and health themes (spec §3.1, checked in
 * ghasool.test.ts): the centred header with its own stamp footer (no other
 * theme has that footer); the editorial `poster` hero with a seal (Nada has
 * the editorial hero `inline`, the rest split, full or mosaic); shelf cards on
 * a square photo; Cairo over Noto Sans Arabic (no beauty or health theme sets
 * Cairo for headings); a plum primary on kaolin grey (the others are
 * greens, teal, crimson, pink, rose, cognac and warm near-blacks on white,
 * cream or smoke);
 * and its own home order with the press, which only this theme has. Pure, the
 * niche's primary, is the opposite: El Messiri over Almarai, a bar header, a
 * split hero, the category rail, promises before the products and a sage page.
 *
 * Motion: `motionLevel: "refined"` (index.ts). The hero is on screen at first
 * paint; photo sections unmask, headings and lines blur in, the banner photo
 * drifts. Reduced motion is honoured by the platform. No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const GHASOOL_KEY = "ghasool";
export const RADIUS = 8;

export const THEME = {
  palette: ["#efedea", "#ead8cf", "#4b3a54", "#2a2230", "#c7a24c"],
  colors: {
    primary: "#4b3a54",
    secondary: "#ead8cf",
    background: "#efedea",
    foreground: "#2a2230",
    muted: "#5f5464",
    border: "#d9d1cf",
    accent: "#c7a24c",
  },
  fonts: { heading: "Cairo", body: "Noto Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  // White packshots of bars, bottles and jars: each shows whole on one white square.
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 12 },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the buy box on a
  // card, the reviews on the rose-clay band.
  productPage: {
    thumbs: "bottom",
    surface: "card",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  // The library grids' card: tight, the price in the brand colour, the cart on the photo.
  card: "compact",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
