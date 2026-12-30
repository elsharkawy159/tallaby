/**
 * Razaz's tokens (`razaz`, the second alternate template of the `perfumes`
 * niche, a Liquid theme on the kit; ROADMAP F-148i, spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.4 and §3).
 *
 * Concept: the mist counter. Many of our perfume stores sell body mists,
 * musk and everyday scents in small and travel sizes and in gift boxes, to
 * young shoppers who find them on Instagram and TikTok. They choose by mood
 * (fresh, sweet, floral, soft musk), then by size. The theme answers in that
 * order: a bottle on a pastel riser, then the moods, then the newest, then the
 * sizes. Shaza (`perfumes-bold`, the primary) is dark and dramatic; Anbar is
 * cognac, oud and smoke; Razaz is daylight, frosted glass and sorbet colours.
 * The name is «رذاذ», the fine spray of a mist; it never appears in the copy.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, from frosted bottles on acrylic risers: orchid `#8f2a72`
 *   (primary: buttons, links, prices, the gift band; white on it 7.7:1), a
 *   deep aubergine ink `#2b1830`, pearl blush `#fdf6f8` (page: a cool pink
 *   white, never cream), sorbet peach `#fbe6dc` (shelf: the hero, the footer,
 *   the size risers), mauve grey `#6b5266` (muted, checked on the page, the
 *   shelf and the white stage in razaz.test.ts). Mint `#9edcc8` is the accent,
 *   for marks only (the circle behind the hero bottle, a riser), never text.
 *   The four moods carry their own pastels (mint, peach, pink, lilac), written
 *   as colour settings the seller can change (`MOOD_COLOURS`, home.ts).
 *   Packshots sit whole on white, 3:4, the product stage.
 * - Type: Baloo Bhaijaan 2 for headings, round and soft like a frosted cap,
 *   set large with weight 600 and nothing else around it; Readex Pro for body,
 *   notes and prices, clean and open at small sizes. No letter-spacing or
 *   uppercase.
 * - Shape: radius 18 everywhere (cards, buttons, risers), since every object
 *   of the trade is rounded acrylic or glass. Container 1320.
 * - Layout (phone first, then a computer):
 *
 *     ┌──────── sorbet peach ─────────────┐   1 hero: split, the bottle at the start on a
 *     │ (mint circle) ╭───────╮  [badge]   │     rounded stage with a mint circle behind it;
 *     │               │ mist  │  Title     │     a badge, the title, line and button beside
 *     │               ╰───────╯  [Shop]    │
 *     ├────────────────────────────────────┤
 *     │         Pick your mood             │   2 THE MOOD PICKER (signature): four pastel
 *     │ ╭────╮ ╭────╮ ╭────╮ ╭────╮        │     tiles, a round photo, the mood, its notes
 *     │ │ (o)│ │ (o)│ │ (o)│ │ (o)│        │     and a chip with the category (2 × 2 on a phone)
 *     │ │Fresh Sweet Floral Musk │         │
 *     │ [▢][▢][▢][▢] framed cards, 3:4     │   3 the newest four on rounded framed cards
 *     │   ▁▁   ▃▃▃   ▅▅▅▅  size risers     │   4 THE SIZE GUIDE (signature): travel, everyday,
 *     │                                    │     gift, three photos stepping up on risers
 *     │ soft musk row (library, 3)         │   5 one mood in a row
 *     │ ▓▓ orchid half │ gift photo ▓▓     │   6 banner two-tone on the brand (photo break)
 *     │ more new scents (library grid, 4)  │   7 the next four newest
 *     │ ╭ newsletter card, tinted ╮        │   8 newsletter split card, then the riser footer
 *     └────────────────────────────────────┘
 *   Headings centre over the moods and the sizes (they are menus); the hero,
 *   the products and the banner read from the start.
 * - The one memorable thing: the pastel moods and the stepped risers, one
 *   family of rounded shapes. Everything else stays quiet: no eyebrows over
 *   headings, no numbers (moods and sizes are not a sequence to follow), no
 *   middle-dot strings, no arrows.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The page began as a warm off-white with a coral accent, the AI-default
 *   cream and terracotta; it is now a cool pearl blush with an orchid brand
 *   and a mint mark, the colours of the bottles themselves.
 * - The moods began as round category tiles in a row, which every beauty
 *   theme has; a tinted tile per mood, with the seller's own notes and a chip
 *   naming the category, says what the shopper actually chooses by.
 * - The sizes began as three equal cards; three photos stepping up on risers
 *   show small, everyday and gift at a glance, without a single number.
 * - The heading face began as El Messiri, which Ward and Beauty Luxe already
 *   set; Baloo Bhaijaan 2 is young and round, and only this theme sets it.
 *
 * Why it is none of the beauty and health themes (spec §3.1, checked in
 * razaz.test.ts): the bar header with its own riser footer; a split hero with
 * the bottle at the start, edge to edge, on the shelf colour, on a stage with
 * a circle behind; framed cards on a tall photo; Baloo Bhaijaan 2 over Readex
 * Pro; an orchid primary (hue about 307°: 27° from Ghasool's plum and 29°
 * from the raspberries, so the test checks it by colour distance, ΔE ≥ 20,
 * as the spec allows) on its own pearl blush page; and a home with the mood
 * picker and the size guide, which only this theme has.
 *
 * Motion: `motionLevel: "refined"` (index.ts). The hero is on screen at first
 * paint; the moods' heading rises word by word, the cards blur in, the size
 * photos unmask, the gift photo drifts. No sticky steps (cinematic's). Reduced
 * motion is honoured by the platform. No React here.
 */
import { L } from "../../../designs/_kit";
import type { ThemeSpec } from "../../kit/theme";

export const RAZAZ_KEY = "razaz";
export const RADIUS = 18;
/** The paper every packshot is shot on (`.editions-inbox/16-alternates/perfumes-razaz/PROMPTS.md`). */
export const STAGE_PAPER = "#ffffff";

export const THEME = {
  palette: ["#fdf6f8", "#fbe6dc", "#8f2a72", "#2b1830", "#9edcc8"],
  colors: {
    primary: "#8f2a72",
    secondary: "#fbe6dc",
    background: "#fdf6f8",
    foreground: "#2b1830",
    muted: "#6b5266",
    border: "#efd9e4",
    accent: "#9edcc8",
  },
  fonts: { heading: "Baloo Bhaijaan 2", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  // White packshots whole at 3:4: a tall mist stays tall, a gift box sits in the middle.
  productStage: { ratio: "3:4", fit: "contain", background: STAGE_PAPER, padding: 12 },
  motion: { reveal: true, hoverZoom: true },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the buy box on a
  // card (radius 18), the reviews on the peach band.
  productPage: {
    thumbs: "bottom",
    surface: "card",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  // The library grids' card: a round cart icon beside the price, light and quick, as an everyday shop's.
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
