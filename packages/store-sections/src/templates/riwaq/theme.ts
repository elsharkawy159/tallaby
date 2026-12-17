/**
 * Riwaq's tokens (`riwaq`, «رِواق», an alternate template of the `modest-wear`
 * niche: abayas, isdals, galabeyas and kaftans, modest sets, hijabs and
 * scarves; a Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.3, wave W5).
 *
 * Concept: the dressing room of a quiet modest-wear house. A riwaq is an
 * arcade, a row of arches: the theme's name is the place, never a word of the
 * trade's copy. The photos carry the scene (garments on wooden hangers along a
 * brass rail, folded stacks, fabric drapes, embroidery close-ups, an alcove
 * with lattice light), never a person, a mannequin or a body form. Five of our
 * fashion stores sell abayas, isdals and galabeyas: their shoppers choose by
 * the kind of garment first and the cloth second, so the theme answers in that
 * order: the kinds as a catalogue index, then the cloth board.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, from the dressing room: limestone `#e6e0d5` (page: a warm stone a
 *   shade deeper than every other fashion page, so the lighter chalk cards and
 *   swatches read as cloth pinned on a wall); smoke `#5c5456` (primary: the
 *   grey-taupe of a chiffon scarf; links, prices, buttons; white on it 7.4:1,
 *   5.6:1 on the page, 4.8:1 on the sand); abaya black `#1d1a15` (ink); lattice sand `#d9cfbe` (shelf: the
 *   cloth board, the hero's panel); walnut grey `#544d40` (muted, ≥ 5.4:1 on
 *   page, sand and chalk). Polished brass `#b8975a` is the accent (the footer's
 *   rail and the swatch pins only: the metal of the rail). Packshots share one chalk paper,
 *   `#f1eee8`, a shade lighter than the page, folded square flat-lays.
 * - Type: IBM Plex Sans Arabic for headings, set medium and very large, the
 *   engineered sans of a fashion house's catalogue (no fashion theme sets it as
 *   its heading); Noto Sans Arabic for body, names and prices, plain and quick
 *   on a phone (no fashion theme sets it as its body). No letter-spacing or
 *   uppercase anywhere.
 * - Shape: 2px corners: cut cloth and pressed paper, not pillows. Container 1320.
 * - Layout (phone first, then a computer):
 *
 *     ┌── bar header ─────────────────────────────┐
 *     │░░ sand panel ░░│ rail of abayas on hangers │  1 hero: three slides (the rail, folded
 *     │ ABAYAS, ISDALS │                           │    isdals, embroidery) with the words on
 *     │ [Shop new in]  │        ● ○ ○  ‖           │    the sand panel at the start side
 *     ├──────────────────────────────────────────┤
 *     │ ▌big tile: Abayas▐  Isdals ........ 3      │  2 the kinds as a catalogue index: huge
 *     │ ▌                ▐  Galabeyas ..... 3      │    names, the first kind as a
 *     │ ▌                ▐  Sets .......... 3      │    big tile beside the list
 *     │ new in: ▢ ▢ ▢ ▢  (names centred under)     │  3 the newest four, folded pieces on square chalk
 *     │ ░ THE CLOTH BOARD ░ ◇crepe ◇cotton ◇linen ◇satin │ 4 SIGNATURE: pinked swatches pinned on sand,
 *     │                                            │    each its note and its category's link
 *     │ more new in (library grid, 4)              │  5 the next four newest
 *     │ ┌ alcove photo ─────────┐                  │  6 banner: the alcove, the words on a card
 *     │ └──────────┌card┐───────┘                  │    over its corner (photo-led break)
 *     │ sets row (library, 3 across)               │  7 one kind in a row
 *     │ ███ letter strip on the smoke ███           │  8 newsletter as a strip on the brand colour
 *     │ ═○══○══○══○══ brass rail ══○══○══○══        │    the rail footer on abaya black
 *     └────────────────────────────────────────────┘
 *   Words align to the start everywhere; the index and the board read as two
 *   ways into the same catalogue: by garment, then by cloth.
 * - The signature (`sections/swatches.ts`), the one memorable thing: the cloth
 *   board. Four fabric close-ups cut with pinked edges, each pinned to the sand
 *   board with a brass pin, under it the cloth's name in the heading face, the
 *   seller's one-line note, and a link to the Nth category of the list the
 *   seller picks. Everything from settings; no claim about any fabric.
 * - The theme's own frame (`sections/rail.ts`): the page closes on abaya black
 *   under a polished brass clothes rail with its rings, drawn in CSS.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The page began as warm cream with a serif display (the generated-page
 *   default): it is now a deeper limestone with chalk cards, and the display
 *   face is a sans set large and calm.
 * - The first plan had Lateef over Almarai, overlay cards and an old-brass
 *   primary: Hindam (menswear #3) took all three, so the type is IBM Plex over
 *   Noto Sans Arabic, the card is centred under square folded flat-lays, and
 *   the brand is smoke (≥ 20 ΔE from every fashion primary; brass stays the
 *   accent of the rail and pins).
 * - The categories began as a photo grid like every fashion sibling; a
 *   catalogue index with huge names and one big tile is how a fashion house
 *   lists its lines, and no fashion theme has it.
 * - The fabrics began as a text list with a hover photo; pinked swatches on a
 *   board are what a dressmaker really pins up, and they link to the shop.
 * - No eyebrows over every heading, no middle-dot meta, no arrows on buttons,
 *   no numbered markers (the index style without numbers: `big`).
 *
 * Why it is none of the fashion themes (spec §3.1, checked in riwaq.test.ts):
 * the bar header with its own rail footer (every kit header and footer pair is
 * taken in fashion); the slideshow hero on a sand panel (no fashion theme opens
 * on a slideshow); centred cards on square photos (no fashion theme draws that
 * pair); IBM Plex Sans Arabic over Noto Sans Arabic (no fashion theme sets
 * either face in that role); a smoke primary at least 20 ΔE from every fashion
 * primary, on a limestone page (no other fashion page is a deep warm stone);
 * and its own home order with the cloth board, the second grid before the
 * banner and the category row last but one. Sitara, the niche's primary, is a
 * wine split hero with an arch, El Messiri over Tajawal on white; Duha, the
 * modest home-wear alternate, is mauve and lilac with a window hero: Riwaq
 * takes none of them.
 *
 * Motion: `motionLevel: "refined"` (index.ts). The hero is on screen at first
 * paint (its slides change on their own and pause on request); the photo
 * sections unmask, headings and lines blur in, the board's swatches reveal in
 * turn, the banner drifts. Reduced motion is honoured by the platform. No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const RIWAQ_KEY = "riwaq";
export const RADIUS = 2;
/** The chalk paper every packshot is shot on, and the stage it sits on. */
export const STAGE_PAPER = "#f1eee8";

export const THEME = {
  palette: ["#e6e0d5", "#d9cfbe", "#5c5456", "#1d1a15", "#b8975a"],
  colors: {
    primary: "#5c5456",
    secondary: "#d9cfbe",
    background: "#e6e0d5",
    foreground: "#1d1a15",
    muted: "#544d40",
    border: "#cbc1ae",
    accent: "#b8975a",
  },
  fonts: { heading: "IBM Plex Sans Arabic", body: "Noto Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  // Garments folded square on the chalk paper, the same frame for every piece.
  productStage: { ratio: "1:1", fit: "cover", background: STAGE_PAPER },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, the buy box on the
  // page, the reviews on the sand band.
  productPage: {
    thumbs: "side",
    surface: "flat",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع تُنسَّق معها", "Pieces to wear with it") },
  },
  // The library grids' card: quiet, the photo and the words with nothing around them.
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
