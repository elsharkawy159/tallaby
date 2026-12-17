/**
 * Hindam's tokens (`hindam`, the second alternate template of the `menswear`
 * niche, a Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.3 and §3, wave W5).
 *
 * Concept: the tailor's house. Zay (the niche's primary) and Tiraz (the first
 * alternate) sell everyday menswear; Hindam serves the other menswear shopper,
 * the one dressing for something: suits, blazers, formal shirts, dress
 * trousers, ties, belts and shoes, the groom's, the office's and the Eid
 * wardrobe. That shopper thinks in occasions first ("what do I wear to the
 * wedding?"), then in pieces. The theme answers in that order. The name is
 * «هندام», a man's turn-out ("حسن الهندام"): a dress word, never a word of
 * the theme's own copy.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, five tokens from the tailor's shop: saddle leather `#5a3720`
 *   (primary: buttons, links, prices, the board's links; white on it 10.5:1),
 *   charcoal worsted `#23262b` (ink, and the occasion board's band and the
 *   footer), shirting pearl `#eceef0` (page: a cool shirt-cloth white, not
 *   cream), canvas interlining `#dfdcd5` (shelf: the newsletter's letter and
 *   soft panels), flannel grey `#53575e` (muted, 6.2:1 on the page, 5.3:1 on
 *   the canvas). Brass `#a8823f` is the accent for marks only. The packshots
 *   sit on one pale flannel paper, `#dcdcda`, the product stage.
 * - Type: Lateef for headings, a book naskh with long strokes, like the
 *   hand on a tailor's order book, set large; Almarai for body, prices and
 *   lists, plain and quick on a phone. No letter-spacing or uppercase.
 * - Shape: radius 0, a pressed crease. Container 1400.
 * - Layout (phone first, then a computer):
 *
 *     ┌──── rail of suits on wooden hangers (full bleed) ────┐   1 hero: full photo, the words at the start
 *     │ SUITS AND SHIRTS FOR THE OCCASION   [Browse]          │
 *     ├───────────────────────────────────────────────────────┤
 *     │ ┌suits photo┐  SUITS ·················  ◯             │   2 categories: a ledger of huge names,
 *     │ │           │  BLAZERS ···············  ◯             │     the first one's photo beside it
 *     │ └───────────┘  SHIRTS … TROUSERS … SHOES              │
 *     │ new in: ▮ ▮ ▮ ▮  (name and price on the photo, 3:4)    │   3 the newest four, overlay cards
 *     │ ███ charcoal band: DRESS FOR THE OCCASION ███████████ │   4 THE OCCASION BOARD (signature): four looks,
 *     │ [tag]▮  [tag]▮  [tag]▮  [tag]▮   wedding, Eid, office  │     each a photo with a swing tag, its pieces
 *     │  pieces list · Shop suits    (swipe on a phone)       │     as a list, a link to its category
 *     │ more new in (library grid, 4)                         │   5 the next four newest
 *     │ ┌tailor's table, wide┐ [card: accessories]            │   6 banner: a card over the wide photo
 *     │ dress trousers row (library, 3 across)                │   7 one category in a row
 *     │ the newsletter as a letter on canvas                  │   8 newsletter, then the tape footer
 *     └───────────────────────────────────────────────────────┘
 *   Text is start-aligned everywhere (an order book, not a poster).
 * - The one signature moment: the occasion board (`sections/occasions.ts`), a
 *   bespoke section on the charcoal band: four looks, each a photo with a
 *   paper swing tag naming the occasion, the pieces that make it as a ruled
 *   list, and a link to the category the seller picked for it. Everything
 *   comes from settings; nothing claims a fabric, a fit or a service.
 * - The theme's own footer (`sections/footer.ts`): the page closes on the
 *   charcoal under a strip of tape-measure ticks.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The board began as four photo tiles with a number each; the occasions are
 *   not a sequence, so the numbers went, and a swing tag (the object a formal
 *   garment is sold with) names each look instead.
 * - The categories began as tall tiles like every fashion sibling; huge names
 *   in the naskh, ruled like an order book, are the store's voice and no
 *   fashion theme lists its categories that way.
 * - The page began as warm ivory next to the AI-default cream; shirting pearl
 *   is cool, so the saddle leather and the charcoal band carry the warmth.
 * - No eyebrows over every heading, no middle-dot meta strings, no arrows on
 *   buttons, no numbers anywhere: nothing on this home is a sequence.
 *
 * Why it is none of the fashion themes (spec §3.1, checked in hindam.test.ts):
 * the minimal header with its own tape footer (every kit header and footer
 * pair is taken in fashion); the full hero at screen height, bleed, the words
 * at the start (Vella centres them, Sibgha is a banner, Sports Luxe a panel);
 * overlay cards on a 3:4 photo (no fashion theme uses the overlay card);
 * Lateef over Almarai (no fashion theme sets either as its heading); a saddle
 * primary at least 20 ΔE from every other fashion primary, on its own pearl
 * page; and its own home order with the occasion board, which only this theme
 * has. Zay is navy on white with a collage hero; Tiraz is olive with an
 * editorial hero and the fabric section.
 *
 * Motion: `motionLevel: "refined"` (index.ts). The hero is on screen at first
 * paint and its photo drifts; the photo sections unmask, headings and lines
 * blur in, the board's heading rises word by word and its looks reveal in
 * turn. Reduced motion is honoured by the platform. No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const HINDAM_KEY = "hindam";
export const RADIUS = 0;
/** The one paper every packshot is shot on (`.editions-inbox/16-alternates/menswear-hindam/PROMPTS.md`). */
export const STAGE_PAPER = "#dcdcda";

export const THEME = {
  palette: ["#eceef0", "#dfdcd5", "#5a3720", "#23262b", "#a8823f"],
  colors: {
    primary: "#5a3720",
    secondary: "#dfdcd5",
    background: "#eceef0",
    foreground: "#23262b",
    muted: "#53575e",
    border: "#cdd0d4",
    accent: "#a8823f",
  },
  fonts: { heading: "Lateef", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1400,
  // Garments laid flat at 3:4 on the flannel paper: cover fills the frame with the paper itself.
  productStage: { ratio: "3:4", fit: "cover", background: STAGE_PAPER },
  motion: { reveal: true, hoverZoom: true },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo on a computer, the
  // buy box flat on the page (radius 0), the reviews on the canvas band.
  productPage: {
    thumbs: "side",
    surface: "flat",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع تناسبها", "Pieces to go with it") },
  },
  // The library grids' card: the classic card, name and price under a clean photo.
  card: "classic",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
