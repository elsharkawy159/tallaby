/**
 * Buqja's tokens (`buqja`, an alternate template of the `handmade-gifts`
 * niche, a Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1 and §3).
 *
 * Concept: a maker's gift-wrapping table. Handmade & Gifts is our fourth
 * industry (46 stores); its sellers make gift boxes and hampers, name pieces,
 * wood and macramé decor, candles, resin pieces and keychains, and painted
 * mugs. Their shoppers start from an occasion (a birthday, a wedding, a new
 * baby, Eid, a thank-you), not from a material. The theme answers in that
 * order. The name is «بُقجة», the cloth bundle gifts were carried in: a gift
 * word that is never a word of the copy.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, from the wrapping table: plum ribbon `#5a2d5f` (primary: the hero
 *   band, buttons, links, prices, the footer; white on it 10.6:1), tissue
 *   `#f5f0e8` (page: the soft paper the pieces are wrapped in), kraft
 *   `#e8dcc8` (shelf: the card shelves, the occasion tags, the hero's stage),
 *   ink `#1d221f`, umber `#574f45` (muted, 7.1:1 on the page, 5.9:1 on the
 *   kraft) and twine `#c29152` (accent: the footer's ribbon and bow and the tags'
 *   punched holes, never text). Packshots sit whole on white, 4:5, on kraft shelf
 *   cards: every piece looks set on brown paper.
 * - Type: Noto Kufi Arabic for headings, set bold and compact, like a rubber
 *   stamp on kraft; Tajawal for body, prices and the tags, light and open. No
 *   letter-spacing or uppercase.
 * - Shape: 10px corners, a paper edge, not a pill. Container 1320.
 * - Layout (phone first, then a computer):
 *
 *     ┌ centred header, the announcement on the plum bar ─────────────┐
 *     │ ███ plum band ███  [kraft stage: the half-open box ] ⟡tag      │  1 hero: split on the brand colour, the photo on a
 *     │ HANDMADE GIFTS…    [                                 ]          │    kraft stage at the start, a pale tag on it
 *     │ Shop by kind │ [▭ boxes][▭ names][▭ decor]                     │  2 categories: a title column, landscape tiles,
 *     │              │ [▭ candles][▭ resin][▭ mugs]   name → arrow      │    names in a row with an arrow
 *     │ new in: ▯ ▯ ▯ ▯ kraft shelf cards, white 4:5 photos            │  3 the newest four
 *     │ GIFT BY OCCASION (signature): five photos pinned like tags,    │  4 the occasion board: each tile a scene, a kraft
 *     │   staggered, each with a kraft tag and "Shop <category>"        │    tag with the occasion, a link to its category
 *     │ candles row (library, 3 across)                                 │  5 one category in a row
 *     │ the worktable: a wide photo with a card over it                 │  6 banner (photo-led break)
 *     │ more new in (library grid, 4)                                   │  7 the next four newest
 *     │ a letter on kraft paper, signed with the store's name           │  8 newsletter as a letter, last
 *     │ ═══ ribbon and bow across the top of the plum footer ═══        │    the ribbon footer: the page closes like a box lid
 *     └──────────────────────────────────────────────────────────────────┘
 * - The one signature moment: the occasion board (`sections/occasions.ts`), a
 *   bespoke section: up to five occasions, each a photo with a notched kraft
 *   tag (a punched hole ringed in twine) and a link to the Nth category the
 *   seller picked, staggered on a computer like tags pinned to a board, a
 *   snapping row of tags on a phone. Its partner is the ribbon footer
 *   (`sections/footer.ts`): a twine ribbon with a bow across the plum panel.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The page began white like every handmade sibling; tissue `#f5f0e8` makes
 *   the white packshot frames read as pieces laid on paper.
 * - The occasions began as the kit's category rail with occasion names (a
 *   list of words); as tags on scene photos linked to real categories they are
 *   the store's identity and its way in.
 * - The hero began as a full photo; a plum band with the box on a kraft stage
 *   and a hanging tag is the wrapping table itself, and no handmade theme has it.
 * - The footer began as the kit's brand footer; the ribbon and bow close the
 *   page like the lid of a wrapped box.
 * - No eyebrows over every heading, no middle-dot strings, no arrows on
 *   buttons (only the category rows' own arrows), no numbers.
 *
 * Why it is none of the handmade and books themes (spec §3.1, checked in
 * buqja.test.ts): the centred header with its own ribbon footer (no theme has
 * that footer); a split hero on the brand colour with the photo on a stage at
 * the start; kraft shelf cards on a 4:5 stage (`shelf/stage`); Noto Kufi
 * Arabic over Tajawal (no handmade or books theme sets Noto Kufi as its heading); a
 * plum primary (hue 294°, at least 50° from every sibling's, Sinnara's olive
 * included) on a tissue page no sibling uses; and its own home order
 * with the occasion board, which only this theme has.
 *
 * Motion: `motionLevel: "refined"` (index.ts). The hero is on screen at first
 * paint and its photo drifts; the photo sections unmask, headings and lines
 * blur in; the occasion board's heading rises word by word and its tiles in
 * turn; nothing pins. Reduced motion is honoured by the platform. No React
 * here.
 */
import { L } from "../../../designs/_kit";
import type { ThemeSpec } from "../../kit/theme";

export const BUQJA_KEY = "buqja";
export const RADIUS = 10;
/** The paper every packshot is shot on, and the frame it sits in on the kraft shelf card. */
export const STAGE_PAPER = "#ffffff";

export const THEME = {
  palette: ["#f5f0e8", "#e8dcc8", "#5a2d5f", "#c29152"],
  colors: {
    primary: "#5a2d5f",
    secondary: "#e8dcc8",
    background: "#f5f0e8",
    foreground: "#1d221f",
    muted: "#574f45",
    border: "#d8c9b2",
    accent: "#c29152",
  },
  fonts: { heading: "Noto Kufi Arabic", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  // Boxes, plates, candles and mugs whole on white: contain on a 4:5 frame with a little air.
  productStage: { ratio: "4:5", fit: "contain", background: STAGE_PAPER, padding: 14 },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, the buy box on the
  // kraft shelf, the reviews on the page.
  productPage: {
    thumbs: "side",
    surface: "shelf",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع أخرى من المتجر", "More pieces from the shop") },
  },
  // The library grids' card: the framed paper card (no other handmade theme draws it).
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
