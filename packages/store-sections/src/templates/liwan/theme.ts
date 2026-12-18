/**
 * Liwan's tokens (`liwan`, the third alternate template of the `menswear`
 * niche, a Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.3 and §3).
 *
 * Concept: the courtyard of an old house at noon. Zay (the niche's primary)
 * sells everyday menswear, Tiraz the casual catalogue, Hindam the suit; Liwan
 * serves the fourth menswear shopper, the one who buys traditional wear:
 * galabeyas in the Egyptian and the Gulf cut, kaftans, linen sets, shawls,
 * prayer caps (taqiyah) and leather sandals and slippers, mostly for Friday,
 * Eid and the turn of the season. That shopper chooses a cut and a cloth
 * first, then a colour. The theme answers in that order. The name is
 * «ليوان», the open hall on a courtyard: a place word, never a word of the
 * theme's own copy.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, from the courtyard: old brass `#706a1a` (primary: the hero panel,
 *   buttons, links, prices; white on it 5.6:1, it on the page 5.1:1), indigo
 *   kohl `#1e2230` (ink: text and the footer band), limestone `#f7f4ec`
 *   (page), sand `#f0eadc` (shelf: the season board and soft panels), dust
 *   `#5b5748` (muted, 6.7:1 on the page, 6:1 on the sand). Indigo dye
 *   `#3d4f74` is the accent for marks only. Every packshot sits on one linen
 *   sand paper, `#ede7d9`, the product stage, shown whole.
 * - Type: Harmattan for headings, a naskh with the long, even strokes of the
 *   hand on a shop sign in the old quarter, set large; Vazirmatn for body,
 *   prices and lists, plain and quick on a phone. No letter-spacing or
 *   uppercase.
 * - Shape: radius 6, a worn stone edge. Container 1320.
 * - Layout (phone first, then a computer):
 *
 *     ┌──── brass panel ──────────────────────────────────────┐   1 hero: split on the brass panel, the photo in a
 *     │  ╭─────╮   GALABEYAS AND KAFTANS FOR FRIDAY AND EID    │     tall arch (a courtyard doorway) at the start
 *     │  │rail │   line · [Browse]                            │
 *     │  ╰─────╯                                              │
 *     ├───────────────────────────────────────────────────────┤
 *     │ HEADING │ ▯ ▯ ▯   the kinds, three across, tall photos   │   2 categories: the heading a column at the start
 *     │         │ ▯ ▯ ▯                                      │
 *     │ new in: ▢ ▢ ▢ ▢  (framed cards, the garment whole)     │   3 the newest four, each shown head to hem
 *     │ ░ sand: FOR FRIDAY, EID AND THE SEASON ░░░░░░░░░░░░░░░ │   4 THE SEASON BOARD (signature): four arched
 *     │ ∩ Friday   ∩ Eid   ∩ Summer   ∩ Winter                 │     photos, each an occasion, its pieces and a
 *     │                                                       │     link to its category (2 × 2 on a phone)
 *     │ more new in (library grid, 4)                         │   5 the next four newest
 *     │ [ sand half | folded galabeyas on a bench ]            │   6 banner: two-tone, half colour, half photo
 *     │ shawls and caps row (library, 3 across)                │   7 one category in a row
 *     │ CUT AND CLOTH: ⌂ Egyptian  ⌂ Gulf  ⌂ Kaftan            │   8 THE CUT AND CLOTH GUIDE (signature): three cuts
 *     │   ▦ cotton  ▤ linen  ▧ wool                            │     drawn as outlines, three weaves as swatches
 *     │ news by letter, between two hairlines                  │   9 newsletter, then the lattice footer
 *     └───────────────────────────────────────────────────────┘
 * - The signature moments: the season board (`sections/seasons.ts`), four
 *   arched photos like the openings of a courtyard, each named for an
 *   occasion or a season, with the pieces that make it and a link to the
 *   category the seller picked; and the cut and cloth guide
 *   (`sections/cut-guide.ts`), the cuts drawn as simple line outlines (the
 *   Egyptian cut, the Gulf cut, the kaftan) each linked to its category, and
 *   the cloths drawn as weave swatches in CSS (plain, slub, twill). Everything
 *   comes from settings; nothing claims an origin, a size or a service.
 * - The theme's own footer (`sections/footer.ts`): the page closes on the
 *   indigo under a band of lattice, like the screen of a mashrabiya, drawn in
 *   CSS.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The board began as a sideways rail of tiles; on a phone it is now 2 × 2
 *   arches, so the four occasions are seen at once, as a choice.
 * - The guide began with photos of each cut; photos of garments alone can't
 *   show a cut's line, so the cuts are outlines (a pattern maker's drawing)
 *   and the cloths are woven swatches. The guide is the one place without a
 *   photo, and it sits after the last photo break.
 * - The page began on cream with a gold primary (the AI default); limestone
 *   with an olive brass and indigo ink is the courtyard, not a gift box.
 * - No crescents, domes or calligraphy flourishes: the theme serves clothes,
 *   and makes no religious claim. No numbers, no eyebrows over every heading,
 *   no arrows on buttons.
 *
 * Why it is none of the fashion themes (spec §3.1, checked in liwan.test.ts):
 * the centred header over its own lattice footer (every kit header and footer
 * pair is taken in fashion); the split hero on the brand panel with the photo
 * in an arch at the start (Sitara's arch sits on the shelf at the end, bleed);
 * framed cards on a 3:4 stage shown whole with a margin (every card style and
 * frame pair is taken, so the axis is the frame as it draws: Tiraz crops its
 * framed 3:4 flat-lays, Liwan shows the garment whole); Harmattan over
 * Vazirmatn (no fashion theme sets Harmattan as its heading); a brass primary
 * at least 20 ΔE from every other fashion primary, on its own limestone page;
 * and its own home order with the season board and the cut guide, which only
 * this theme has.
 *
 * Motion: `motionLevel: "refined"` (index.ts). The hero is on screen at first
 * paint; the photo sections unmask, headings and lines blur in, the board's
 * heading rises word by word and its arches reveal in turn, the guide's cuts
 * enter one by one. Reduced motion is honoured by the platform. No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const LIWAN_KEY = "liwan";
export const RADIUS = 6;
/** The one paper every packshot is shot on (`.editions-inbox/16-alternates/menswear-liwan/PROMPTS.md`). */
export const STAGE_SAND = "#ede7d9";

export const THEME = {
  palette: ["#f7f4ec", "#f0eadc", "#706a1a", "#1e2230", "#3d4f74"],
  colors: {
    primary: "#706a1a",
    secondary: "#f0eadc",
    background: "#f7f4ec",
    foreground: "#1e2230",
    muted: "#5b5748",
    border: "#ddd6c6",
    accent: "#3d4f74",
  },
  fonts: { heading: "Harmattan", body: "Vazirmatn" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  // Long garments at 3:4 on the sand paper, shown whole (contain) with a margin of the same sand: head to hem, never cropped.
  productStage: { ratio: "3:4", fit: "contain", background: STAGE_SAND, padding: 14 },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the buy box on the sand
  // shelf, the reviews on the page colour.
  productPage: {
    thumbs: "bottom",
    surface: "shelf",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع أخرى تناسبها", "More pieces to go with it") },
  },
  // The library grids' card: framed, like the main grid's.
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
