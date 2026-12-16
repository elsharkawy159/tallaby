/**
 * Tiraz's tokens (`tiraz`, an alternate template of the `menswear` niche, a
 * Liquid theme on the kit; ROADMAP F-148i, spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.3 and §3).
 *
 * Concept: the outfitter's cutting room. Most of our fashion stores sell
 * casual men's and unisex clothing: shirts, polos, overshirts, jackets and
 * chinos. Their shoppers arrive on a phone from Instagram and want three
 * things: what is new, what kind of piece, and what the piece is like up
 * close (its collar, cuff, cloth and cut). The theme answers in that order.
 * The name is the tiraz, the woven band of Egypt's old textile workshops: a
 * cloth word, never a word of the trade's own copy.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, five tokens from the trade's own cloth: olive drill `#4a5427`
 *   (primary: the hero band, buttons, links, the note dots; white on it
 *   8.1:1), graphite `#1f231c` (ink), sage-grey chalk `#eef0ea` (page: a cool
 *   chalk wall, not warm cream), chino khaki `#e2dccb` (shelf: the fit band and
 *   soft panels), lichen grey `#555a4c` (muted, 6.2:1 on the page, 5.2:1 on
 *   khaki). Brick `#9c4a2e` is the accent for marks only (the kit draws none).
 *   The packshots sit on one stone paper, `#e6e6df`, the product stage.
 * - Type: Noto Kufi Arabic for headings, square and tailored like a woven
 *   label, set very large in the hero; Cairo for body, prices and notes, open
 *   and quick to read on a phone. No letter-spacing or uppercase.
 * - Shape: 2px corners, a pressed seam. Container 1320.
 * - Layout (phone first, then a computer):
 *
 *     ┌──────────── olive band ─────────────┐   1 hero: editorial `below`, on the brand colour:
 *     │ SHIRTS, POLOS                       │     the title is the picture, a framed rail photo
 *     │ AND JACKETS        ┌──────────┐     │     tucked under it at the end, line and button
 *     │ line               │ rail 4:5 │     │     at the start
 *     │ [Shop new in]      └──────────┘     │
 *     ├─────────────────────────────────────┤
 *     │ [tile][tile][tile][tile]            │   2 categories: four tall tiles, the name on a card
 *     │ new in: ▭ ▭ ▭ ▭  (framed, 3:4)      │   3 the newest four, framed cards on the stone paper
 *     │ ┌flat-lay ①②③④┐  ① collar …        │   4 FABRIC & FIT (the signature): a shirt laid flat
 *     │ └──────────────┘  ② buttons …       │     with numbered dots, the same notes as a legend,
 *     │ [slim] [regular] [relaxed]  (khaki) │     then three drawn cuts on the khaki band
 *     │ trousers row (library, 3 across)    │   5 one category in a row
 *     │ ══════ wide shelf photo ══════      │   6 banner: the shelf of folded piles, words under it
 *     │ more new in (library grid, 4)       │   7 the next four newest
 *     │ newsletter, words beside the form   │   8 newsletter on khaki, then the columns footer
 *     └─────────────────────────────────────┘
 *   Text is start-aligned everywhere (a catalogue, not a poster); only the
 *   cut cards centre their drawing.
 * - The one signature moment: "Fabric & fit" (`sections/fabric-fit.ts`), a
 *   bespoke section: the photo's dots open the seller's notes on the collar,
 *   buttons, cuff and cloth (the platform's hotspot runtime, no script), the
 *   same notes stand beside it as a numbered legend (numbers here are a key,
 *   dot to note), and a row of three drawn shirt outlines names the cuts.
 *   Everything comes from settings; nothing claims a fabric, size or spec.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The page began as `#f3f2ed`, a warm off-white next to the AI-default cream;
 *   it is now the cooler sage chalk `#eef0ea`, so the khaki band reads as cloth
 *   against a wall, not cream on cream.
 * - The packshots began as white 1:1 like every sibling; a catalogue of
 *   clothes on one stone paper at 3:4 shows the garment larger on a phone and
 *   is the art direction the fashion bar asks for.
 * - The hero began on the page colour; on the olive band the huge kufi title
 *   is the store's identity in one look, and the signature stays the second,
 *   quieter moment below.
 * - No eyebrows over every heading, no middle-dot meta strings, no arrows on
 *   buttons; numbers only where they key a dot to its note.
 *
 * Why it is none of the fashion themes (spec §3.1, checked in tiraz.test.ts):
 * the centred header with the columns footer (no fashion theme pairs them);
 * the editorial hero `below` on the brand colour (Hareer has it `beside`,
 * Streetwear as a `poster`); framed cards on a 3:4 photo with the categories
 * as chips (Sitara and Streetwear frame theirs on the site stage); Noto Kufi
 * Arabic over Cairo (no fashion theme sets either); an olive primary on a
 * sage page (the others are navy, plum, black, blue, rose, terracotta, sea
 * blue, teal, forest green and maroon on white or warm paper); and its own
 * home order with the fabric-and-fit section, which only this theme has. Zay,
 * the niche's primary, is the opposite: Readex Pro, a centred header with the
 * line footer, a numbered collage hero and centred cards on white.
 *
 * Motion: `motionLevel: "refined"` (index.ts). The hero is on screen at first
 * paint; the photo sections unmask, headings and lines blur in, the banner
 * drifts. The fabric section's photo never drifts, so its dots stay on the
 * collar and cuff. Reduced motion is honoured by the platform. No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const TIRAZ_KEY = "tiraz";
export const RADIUS = 2;
/** The one paper every packshot is shot on (`.editions-inbox/16-alternates/tiraz/codex/codex-prompt.md`). */
export const STAGE_PAPER = "#e6e6df";

export const THEME = {
  palette: ["#eef0ea", "#e2dccb", "#4a5427", "#1f231c", "#9c4a2e"],
  colors: {
    primary: "#4a5427",
    secondary: "#e2dccb",
    background: "#eef0ea",
    foreground: "#1f231c",
    muted: "#555a4c",
    border: "#cfd1c6",
    accent: "#9c4a2e",
  },
  fonts: { heading: "Noto Kufi Arabic", body: "Cairo" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  // Clothing flat-lays at 3:4 on the stone paper: cover fills the frame with the paper itself.
  productStage: { ratio: "3:4", fit: "cover", background: STAGE_PAPER },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo (a phone reads them
  // as a row), the buy box on a card, the reviews on the khaki band.
  productPage: {
    thumbs: "bottom",
    surface: "card",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  // The library grids' card: the editorial card, quiet type under a clean photo.
  card: "editorial",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
