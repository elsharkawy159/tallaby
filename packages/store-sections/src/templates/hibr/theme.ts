/**
 * Hibr's tokens (`hibr`, the second alternate template of the `tshirts`
 * niche, a Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §2–§3, wave W6).
 *
 * Concept: the print studio. Streetwear (the niche's primary) is a black
 * poster for a streetwear label; Sibgha (the first alternate) is a dye house
 * for plain basics, where colour is the merchandise. Hibr serves the third
 * T-shirt seller: the small graphic-tee brand that prints its own designs
 * and releases them in drops (printed tees, long sleeves, hoodies,
 * sweatshirts, tote bags). Here the print is the merchandise, and the shop
 * reads like the studio it comes out of: tees pegged on a drying line, ink
 * trays and squeegees, proof sheets with registration marks. The name is
 * «حِبر», ink: a studio word, never a word of the theme's own copy.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, five tokens from a print studio: print red `#b8172f` (primary:
 *   the hero's panel, buttons, links, prices, the stamp; white on it 6.6:1,
 *   it on the page 5.4:1 and on the shelf 4.6:1), press black `#17181c` (ink:
 *   the drop line's band and every word), newsprint `#ebeae4` (page: a raw,
 *   slightly grey paper, not cream and not white), proof grey `#dad8d0`
 *   (shelf: the gallery's band and soft panels) and graphite `#54545a`
 *   (muted, 6.2:1 on the page, 5.3:1 on the shelf). Print yellow `#efb81a`
 *   is the accent (`--sf-sun`): the drying line's pegs and one chip of the
 *   footer's colour bar, never text. Packshots sit on one pale paper,
 *   `#f4f3ef`, the product stage.
 * - Type: Marhey for headings, a hand-drawn display face with a brush's
 *   swell, like lettering cut for a screen; Noto Kufi Arabic for names,
 *   prices and text, sturdy and plain on a phone. No letter-spacing or
 *   uppercase.
 * - Shape: radius 4, a trimmed print's corner. Container 1320.
 * - Layout (phone first, then a computer):
 *
 *     ┌ centred header: menu · NAME · search cart ───────────────┐
 *     │ ▉▉▉ print red panel ▉▉▉ │ tees pegged on a line (photo) │   1 hero: split, the photo at the start,
 *     │ PRINTED TEES IN NEW…     │                               │     the words on the red panel
 *     │ squares of the kinds, the name on a paper label          │   2 categories: square tiles, label on
 *     │ new in: □ □ □ □  (plain cards, square)                   │   3 the newest four (journey)
 *     │ ⊕ wide photo: the studio's drying line ⊕                 │   4 THE DROP LINE (signature): the drop's
 *     │ DROP NAME  [stamp: winter release]                       │     name, a stamped date line, a wide
 *     │ ──●───────●───────●───────●──  cord and pegs              │     photo with registration marks, and
 *     │  ▯ tilted  ▯ cards  ▯ hang  ▯                            │     the drop's pieces hanging from a cord
 *     │ one category in a row (library, 3 across)                │   5 tote bags (the 4th category)
 *     │ prints pinned up: staggered instant prints (gallery)     │   6 photo-led break
 *     │ more new in (library grid, 4)                            │   7 the next four newest
 *     │ newsletter as a split band, then the proof-sheet footer  │   8 newsletter
 *     └──────────────────────────────────────────────────────────┘
 *   Text is start-aligned everywhere but the centred header.
 * - The one signature moment: the drop line (`sections/print-line.ts`), a
 *   bespoke section on the press-black band: a drop's name, a date line set
 *   as a rubber stamp, a wide photo marked with registration crosses, and the
 *   drop's pieces hanging from a cord on yellow pegs, each card tilted a
 *   little as a print on a line hangs. The seller names the drop and picks
 *   its pieces (featured by default); nothing counts down, nothing claims
 *   scarcity.
 * - The theme's own footer (`sections/footer.ts`): a proof sheet, the colour
 *   bar of the inks across its top edge and registration crosses at its
 *   corners, on the newsprint page.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The first page was press black with an acid accent: that is Streetwear,
 *   and the generic "near-black + neon" tell. The page went to newsprint and
 *   the brand to one print red, which is how a studio's proof looks.
 * - The drop began as a sideways row of large cards: that is Sibgha's drop.
 *   The cord, the pegs, the hang and the stamp make it the studio's own, and
 *   its pieces are the ones the seller features, not the newest again.
 * - No eyebrows over every heading, no numbers on the drop (a drop is not a
 *   sequence), no countdown, no arrows on buttons.
 *
 * Why it is none of the fashion themes (spec §3.1, checked in hibr.test.ts):
 * the centred header with its own proof footer (every kit header and footer
 * pair is taken in fashion); a split hero on the brand colour with the photo
 * at the start in a rounded panel (Siyyan's split is a bleed at the end);
 * plain cards on a square photo (no fashion theme uses that pair); Marhey over
 * Noto Kufi Arabic (no fashion theme sets either in those roles); a print red
 * at least 20 ΔE from every other fashion primary, on its own newsprint page;
 * and its own home order with the drop line, which only this theme has.
 *
 * Motion: `motionLevel: "cinematic"` (index.ts). The level fades the hero's
 * words out as it leaves the screen and unmasks or blurs in the rest; this
 * theme spends its one bold moment on the drop line, whose photo drifts as
 * the page scrolls while its heading rises word by word and its cards drop
 * onto the line in turn. Reduced motion is honoured by the platform. No
 * React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const HIBR_KEY = "hibr";
export const RADIUS = 4;
/** The one paper every packshot is shot on (`.editions-inbox/16-alternates/tshirts-hibr/PROMPTS.md`). */
export const STAGE_PAPER = "#f4f3ef";

export const THEME = {
  palette: ["#ebeae4", "#dad8d0", "#b8172f", "#17181c", "#efb81a"],
  colors: {
    primary: "#b8172f",
    secondary: "#dad8d0",
    background: "#ebeae4",
    foreground: "#17181c",
    muted: "#54545a",
    border: "#c9c7bf",
    accent: "#efb81a",
  },
  fonts: { heading: "Marhey", body: "Noto Kufi Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  // Square flat-lays on the pale paper: contain shows every print whole, edge to edge of the tee.
  productStage: { ratio: "1:1", fit: "contain", background: STAGE_PAPER },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo (a phone's way), the
  // buy box on the proof-grey card, the reviews on the print red band.
  productPage: {
    thumbs: "bottom",
    surface: "card",
    band: "brand",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("تصاميم أخرى", "More designs") },
  },
  // The library grids' card: compact, a tight name and price under the photo (bold, unlike its gallery neighbours
  // Streetwear (framed) and Sibgha (icon)).
  card: "compact",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
