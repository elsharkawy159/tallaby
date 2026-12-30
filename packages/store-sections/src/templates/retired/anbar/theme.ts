/**
 * Anbar's tokens (`anbar`, an alternate template of the `perfumes` niche, a
 * Liquid theme on the kit; ROADMAP F-148i, spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.4 and §3).
 *
 * Concept: the perfumer's cabinet. Perfume, body mist, musk, oud and attar
 * oils and bakhoor are what our beauty stores sell most. Their shoppers
 * choose by scent family first (oud or musk, floral or fresh), then by the
 * bottle. The theme answers in that order: the bottle as a framed print on
 * amber, then the families as arched niches with their notes, then the
 * bottles on their shelves. The name is ambergris and amber resin, the
 * oldest word of the trade; it never appears in the theme's own copy.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, from resin, smoke and wood: cognac amber `#6b3312` (primary: the
 *   hero band, the banner panel, buttons, links; white on it 9.6:1), oud
 *   black `#241812` (ink), incense-smoke grey `#ece8e5` (page: a pale smoke
 *   with a trace of rose, no yellow, so it never reads as cream), sandalwood
 *   `#e3d8cc` (shelf: the product niches and the letter band), aged wood
 *   `#5e4d44` (muted, checked on the page and the shelf in anbar.test.ts).
 *   Resin gold `#b0843f` is the accent, for hairlines only (the niches'
 *   inner frame, the rule under the board's heading), never text.
 *   Packshots sit on one alabaster paper, `#ede6de`, the product stage.
 * - Type: Noto Kufi Arabic for headings, an architectural kufi set large and
 *   light, like a name cut into a stopper; IBM Plex Sans Arabic for body,
 *   notes and prices, calm and exact at small sizes. No letter-spacing or
 *   uppercase.
 * - Shape: radius 0 on panels and buttons; the only curve is the arch of the
 *   scent niches, so it stays the theme's one memorable shape. Container 1360.
 * - Layout (phone first, then a computer):
 *
 *     ┌─────────── cognac band ────────────┐   1 hero: editorial `beside` on the brand colour:
 *     │ PERFUME, OUD        ┌────────┐     │     the huge kufi title at the start, the bottle
 *     │ AND MUSK            │ bottle │     │     as a framed print at the end (4:5, a hairline
 *     │ line  [Shop]        │  4:5   │     │     frame), line and button under the title
 *     ├────────────────────────────────────┤
 *     │        Scent families  ───         │   2 THE SCENT BOARD (signature): the store's
 *     │ ╭──╮ ╭──╮ ╭──╮ ╭──╮ ╭──╮          │     categories as arched niches, each with its
 *     │ │  │ │  │ │  │ │  │ │  │          │     family's key notes listed one per line
 *     │ Oud  Musk Flor Fres Warm          │     (a phone swipes them)
 *     │ ──── notes ────                    │
 *     │ [▢][▢][▢][▢]  bottles on shelves   │   3 the newest four, shelf cards, 3:4 on alabaster
 *     │ ═══ bakhoor photo, card over it ══ │   4 story `overlap` on the smoke-dark band (photo break)
 *     │ warm family row (library, 3)       │   5 one family in a row
 *     │ [photo rising] on a cognac panel   │   6 banner `inset` on the brand colour (photo break)
 *     │ more new bottles (library grid, 4) │   7 the next four newest
 *     │      a letter on sandalwood        │   8 newsletter `letter`, then the ruled line footer
 *     └────────────────────────────────────┘
 *   Headings centre over the board, the products and the letter (a vitrine
 *   is symmetric); the hero and the story read from the start.
 * - The one signature moment: the scent board (`sections/scent-board.ts`).
 *   Everything else stays quiet: no eyebrows over every heading, no numbers
 *   (the families are not a sequence), no middle-dot strings, no arrows.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The page began as `#f3eee9`, a warm off-white next to the AI-default
 *   cream with a brown accent; it is now the cooler incense-smoke `#ece8e5`,
 *   and the brown is a deep resin, not terracotta.
 * - The products began on white 1:1 packshots like every beauty sibling; one
 *   alabaster paper at 3:4 shows a bottle taller and lets the sandalwood shelf
 *   card read as a niche around it.
 * - The board began as round tiles with a number on each; numbers said
 *   nothing (families are not a sequence), and the arch with a gilt inner
 *   line is the perfume cabinet itself.
 * - The hero began full-bleed on a dark photo, which is Shaza's (the
 *   niche's primary); the framed print on a flat cognac band is calmer and
 *   lets the title be the picture.
 *
 * Why it is none of the beauty and health themes (spec §3.1, checked in
 * anbar.test.ts): the centred header with the ruled line footer (no beauty
 * or health theme pairs them); the editorial hero `beside` on the brand
 * colour; shelf cards on a 3:4 photo; Noto Kufi Arabic over IBM Plex Sans
 * Arabic (no beauty or health theme sets this heading face); a cognac
 * primary (hue about 22°, at least 30° from every sibling's: oxblood, rose,
 * pink, the greens and teal, and the near-black plum) on its own smoke page;
 * and a home with the scent board, which only this theme has.
 *
 * Motion: `motionLevel: "cinematic"` (index.ts). The hero is on screen at
 * first paint and its words fade as the page scrolls past; the board's
 * niches and the photo sections unmask, headings and lines blur in, the
 * banner photo drifts. Cinematic suits the trade (perfume is sold on mood)
 * and costs nothing in clarity, since every moving part is a reveal that
 * plays once. Reduced motion is honoured by the platform. No React here.
 */
import { L } from "../../../designs/_kit";
import type { ThemeSpec } from "../../kit/theme";

export const ANBAR_KEY = "anbar";
export const RADIUS = 0;
/** The one paper every packshot is shot on (`.editions-inbox/16-alternates/perfumes-anbar/PROMPTS.md`). */
export const STAGE_PAPER = "#ede6de";

export const THEME = {
  palette: ["#ece8e5", "#e3d8cc", "#6b3312", "#241812", "#b0843f"],
  colors: {
    primary: "#6b3312",
    secondary: "#e3d8cc",
    background: "#ece8e5",
    foreground: "#241812",
    muted: "#5e4d44",
    border: "#d3c7bb",
    accent: "#b0843f",
  },
  fonts: { heading: "Noto Kufi Arabic", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1360,
  // Bottles at 3:4 on the alabaster paper: cover fills the frame with the paper itself.
  productStage: { ratio: "3:4", fit: "cover", background: STAGE_PAPER },
  motion: { reveal: true, hoverZoom: true },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the buy box flat on
  // the page (radius 0), the reviews on the sandalwood band.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  // The library grids' card: the editorial card, quiet type under a clean photo.
  card: "editorial",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
