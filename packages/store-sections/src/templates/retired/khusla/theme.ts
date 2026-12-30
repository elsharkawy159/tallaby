/**
 * Khusla's tokens (`khusla`, an alternate template of the `haircare` niche, a
 * Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.4 and §3).
 *
 * Concept: the rinse bar of a clean salon. Nine of our beauty stores sell hair
 * care: shampoos, conditioners, masks, oils and serums, styling creams and the
 * tools (brushes, combs, bonnets). Their shoppers think in a routine, not in a
 * catalogue: what do I wash with, what goes on after, what do I leave in. The
 * theme answers in that order. The niche's primary, Sage (`botanica`), is green
 * and botanical; Khusla is the opposite: cool water, glazed tile and glass.
 * The name is «خصلة», a lock of hair: a hair word, never a word of the copy.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, five tokens from a rinse bar: lacquer blue `#1f3b6e` (primary: the
 *   routine band, buttons, links, prices; white on it 11:1), deep ink
 *   `#121c2b`, porcelain `#f3f6f9` (page: a cool tile white, not cream), mist
 *   `#dde5ec` (shelf: the soft panels and the newsletter card), slate
 *   `#4b5a6b` (muted, 6.6:1 on the page, 5.5:1 on the mist). Sky `#7fa7d6` is
 *   the accent for marks only. Packshots sit whole on white, 3:4, on a framed
 *   paper card: tall bottles stay tall.
 * - Type: IBM Plex Sans Arabic for headings, set bold: crisp and engineered, like
 *   salon signage on glass; Tajawal for body, prices and step lines, light and open.
 *   No letter-spacing or uppercase.
 * - Shape: 12px corners, a soft tile edge. Container 1360.
 * - Layout (phone first, then a computer):
 *
 *     ┌──────── big tile-ledge photo ────────┐┌─tile─┐   1 hero: mosaic `ticket`: one big photo with a paper
 *     │                                      ││brush │     ticket (title, line, button) on its foot, two
 *     │ ┌ticket──────────┐                   │├─tile─┤     quiet mood photos stacked beside it (under it on
 *     │ │ HAIR CARE, STEP│                   ││ mask │     a phone)
 *     │ └────────────────┘                   │└──────┘
 *     │ [ big ][s][s]  bento of the six kinds, names on paper tags   2 categories
 *     │ new in: ▯ ▯ ▯ ▯ framed white cards, tall bottles whole      3 the newest four
 *     │ ███ ROUTINE on the lacquer band ███████████████████████    4 THE ROUTINE (signature): wash → condition →
 *     │  ①────②────③────④   texture photo, the step, its category    mask → style, each step a texture photo and a
 *     │  [chips: by hair type] (only when the seller picks them)     link to its category; hair-type chips
 *     │ styling row (library, 3 across)                              5 one category in a row
 *     │ heading, then a wide glass-shelf photo (mist band)           6 banner (photo-led break)
 *     │ more new in (library grid, 4)                                7 the next four newest
 *     │ newsletter: a big headline over a ruled row                  8 newsletter, then the tile footer
 *     └──────────────────────────────────────────────────────────
 *   Text is start-aligned everywhere; the routine reads as one line of steps.
 * - The one signature moment: "The routine" (`sections/routine.ts`), a bespoke
 *   section: four numbered steps on the brand band, joined by one thin rule
 *   (numbers here are a real sequence), each with a texture photo (lather,
 *   cream, mask, styling cream), its words, and a link to the Nth category the
 *   seller picked; under them, optional chips of the categories the seller
 *   picks for hair types. Everything comes from settings; nothing claims a
 *   result.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The page began as pure white like every beauty sibling; porcelain
 *   `#f3f6f9` is cool, so the white packshot cards read as tiles on a wall.
 * - The routine began as the kit's `steps` band on the shelf colour (Pure has
 *   it); on the lacquer band with real texture photos and live category links
 *   it is the store's identity, not a list.
 * - The hero began as a split; a ticket over a wet tile ledge is salon signage
 *   and no beauty theme has it.
 * - No eyebrows over every heading, no middle-dot meta strings, no arrows on
 *   buttons; numbers only on the routine's steps.
 *
 * Why it is none of the beauty and health themes (spec §3.1, checked in
 * khusla.test.ts): the bar header with its own tile footer (no beauty or
 * health theme has that footer); the mosaic hero as a `ticket` (Beauty Bold has the
 * collage, Ward the bento); framed cards on the site's stage (`framed/stage`);
 * IBM Plex Sans Arabic over Tajawal (no beauty or health theme sets IBM Plex
 * as its heading); a blue primary (hue 218°) on a cool porcelain page (the others
 * are green, olive, sage, rose, crimson, magenta and near-black on white or
 * warm paper); and its own home order with the routine, which only this theme
 * has. Anbar (amber, dark) and Ghasool (clay), the two other new themes of
 * this wave, are warm and share the centred header, the line footer and Noto
 * Kufi over IBM Plex; this one takes none of them and is cool.
 *
 * Motion: `motionLevel: "refined"` (index.ts). The hero is on screen at first
 * paint; the photo sections unmask, headings and lines blur in, the banner
 * drifts. Sticky steps belong to the cinematic level, so the routine reveals
 * its steps in turn and never pins. Reduced motion is honoured by the
 * platform. No React here.
 */
import { L } from "../../../designs/_kit";
import type { ThemeSpec } from "../../kit/theme";

export const KHUSLA_KEY = "khusla";
export const RADIUS = 12;
/** The paper every packshot is shot on and the stage it sits on. */
export const STAGE_PAPER = "#ffffff";

export const THEME = {
  palette: ["#f3f6f9", "#dde5ec", "#1f3b6e", "#121c2b", "#7fa7d6"],
  colors: {
    primary: "#1f3b6e",
    secondary: "#dde5ec",
    background: "#f3f6f9",
    foreground: "#121c2b",
    muted: "#4b5a6b",
    border: "#cdd6df",
    accent: "#7fa7d6",
  },
  fonts: { heading: "IBM Plex Sans Arabic", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1360,
  // Tall bottles, tubes and jars whole on white: contain on a 3:4 frame with a little air.
  productStage: { ratio: "3:4", fit: "contain", background: STAGE_PAPER, padding: 16 },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the buy box on a card,
  // the reviews on the mist band.
  productPage: {
    thumbs: "bottom",
    surface: "card",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("أكمل الروتين", "Complete the routine") },
  },
  // The library grids' card: the paper card with a hairline, like the kit grid's.
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
