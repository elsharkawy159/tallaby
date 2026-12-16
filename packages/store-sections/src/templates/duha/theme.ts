/**
 * Duha's tokens (`duha`, an alternate template of the `lingerie-sleepwear`
 * niche for modest pyjamas and home wear: cotton and satin pyjama sets, house
 * galabeyas, robes and kids' pyjamas; a Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.3, W2).
 *
 * Concept: a slow Friday morning at home. Late-morning light (الضحى, the
 * theme's name: a time of day, never a word of the trade's copy) comes through
 * a window onto a made bed and a stack of folded sets. The page is quiet and
 * lilac-white like a pillowcase; the brand is one deep dusk mauve, the colour
 * of a satin set; type is a soft book hand. Nothing shouts: the store sells
 * clothes for home, and the shopper (most arrive on a phone from Instagram)
 * wants to see the kinds of set, the fabrics and the new pieces, calmly.
 * The words never describe mornings, sleep or the home (template-copywriter
 * §2): the mood lives in the photos, light and type only.
 *
 * The one memorable thing (the signature, `sections/`):
 * - **Fabric and feel** (`sections/fabrics.ts`): cotton, satin, jersey and
 *   flannel as four big texture tiles drawn in CSS (a weave, a satin sheen, a
 *   knit rib, a check), each with its name on a paper hang tag, each opening
 *   the shop's search for that fabric. Words and links from settings; no claim
 *   about any fabric. Home wear is chosen by fabric first, and no other
 *   theme shops by fabric.
 * Around it, two quieter bespoke parts make the theme's own frame:
 * - **The morning hero** (`sections/morning.ts`, `hr--morning`): the words
 *   centred on the lilac linen band, soft window light falling across it in
 *   two diagonal shafts (pure CSS), and under them the photo in a wide window
 *   frame with softly arched top corners and a thin pane line.
 * - **The piped footer** (`sections/piping.ts`, `ft--piping`): the page ends
 *   on the linen colour under a round cord in the brand colour and a fine
 *   stitch line, like the piping on a pyjama collar; the store's name in the
 *   book hand at the start, the pages and contact as two columns at the end.
 *   (Burum, the kidswear alternate, took the centred scalloped `hem` footer
 *   the first plan named, so this edge is piped and the layout not centred.)
 *
 * Why it is none of its siblings (spec §3.1, checked in `duha.test.ts`):
 * - Vella, the niche's primary, is black and white Rubik with the bar header,
 *   the brand footer, a full-screen photo hero with centred words on a scrim
 *   and plain tall cards. Duha has no scrim and no black: a lilac page, a
 *   mauve brand, a book-hand heading, the centred header with its own hem
 *   footer, words above a window-framed photo, soft shelf cards.
 * - Fashion's other themes (Hareer, Bold, Warm, Mawja, Sports, Sitara,
 *   Streetwear, Zay, Tiraz, Sibgha, Noura, Jouri, Dafa, Mihna): none sets
 *   Scheherazade New or Harmattan (fonts used by no template at all); their
 *   primaries are navies and blues, plums and wines, terracotta, black,
 *   teals, greens, olive and violet: dusk mauve sits in a 30° hue family of
 *   its own among them, and no page of theirs is lilac. Every kit
 *   header+footer pair is taken in fashion, so the footer is the theme's own.
 *   Burum (kidswear) also has the centred header, with its scalloped hem
 *   footer and shelf cards: Duha's pair is centred+piping and its main card
 *   is centred names under tall photos on the linen band.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, five tokens and one paper:
 *   pillow white `#f5f3f7` (page: a cool lilac-white, not cream, not white);
 *   dusk mauve `#6a3a6e` (primary: buttons, links, prices; white on it 8.6:1);
 *   aubergine grey `#2a2230` (ink); lilac linen `#ebe4ef` (shelf: the hero
 *   band, the cards, the footer); heather `#5d5464` (muted, ≥ 4.5:1 on page,
 *   shelf and the packshot paper); a hairline `#ddd4e2`. Butter `#e9c77b` is
 *   the accent for marks only (it reaches no kit section): it is the colour
 *   of the light in the photos. The packshots share one pale lilac-grey paper,
 *   `#ece8ef`, the product stage.
 * - Type: Scheherazade New for headings, a calm, round naskh book hand, set
 *   large and loose (the hero is the type plus the photo); Harmattan for body,
 *   names and prices, a plain sans from the same type family's world, quick to
 *   read on a phone. No letter-spacing or uppercase.
 * - Shape: 14px corners, soft like a pressed pillow; tags and cards round
 *   off at the same scale. Container 1280: a narrower, quieter page.
 * - Layout (phone first, then a computer):
 *     ┌── centred header ────────────────────┐
 *     │   ╲  light   ╲      (linen band)     │  1 hero (morning): eyebrow, big book-hand
 *     │      PYJAMAS AND HOME WEAR           │    heading, line, two links, centred;
 *     │       line · [Shop] [New in]         │    then the wide photo in a window frame
 *     │   ╭──────────── window ───────────╮  │
 *     │   │  bed corner, folded sets      │  │
 *     ├───┴───────────────────────────────┴──┤
 *     │ [panel ▢][panel  ▢]                   │  2 categories as tinted panels, the photo at
 *     │ [panel   ▢][panel ▢]                  │    the end, the name and a button at the start
 *     │ new in: ▭ ▭ ▭ ▭ (on the linen band)  │  3 the newest four, kit grid, centred cards 3:4
 *     │ [weave][satin][rib][check] + tags    │  4 FABRIC AND FEEL (the signature)
 *     │ ┌ linen panel  ┐ flat-lay rising     │  5 story, inset: one satin set and a robe
 *     │ kids' row (library, 3 across)        │  6 one category in a row
 *     │ ═══ wide dresser photo ═══ words     │  7 banner, the photo then the words
 *     │ most ordered (library grid, 4)       │  8 the four most ordered
 *     │ ✉ a letter card on the tint          │  9 newsletter as a letter
 *     │ ━━━━ piped edge ┄┄┄┄ name │ cols    │
 *     └──────────────────────────────────────┘
 *   The hero centres; everything after it aligns to the start, so the page
 *   reads like a catalogue under one quiet set piece.
 * Review against the generic defaults (pass 2), and what changed:
 * - First palette was warm cream with a rose primary, the AI default and
 *   Hareer's neighbour: changed to a cool lilac-white and a dusk mauve, the
 *   satin set's own colour.
 * - First hero was the kit's full photo under a scrim: that is Vella. The
 *   morning hero keeps the photo unscreened and lets light be the decoration.
 * - The fabric tiles began as four photos; drawn textures need no photo, show
 *   the fabric itself at any size, and take the store's own colours.
 * - No eyebrows over every heading, no numbers (nothing is a sequence), no
 *   arrows on links, no middle-dot strings.
 * - Product stage: 3:4 cover on the lilac-grey paper. A pyjama set laid flat
 *   is tall (top above trousers), so a portrait frame shows it larger than a
 *   white square would on a phone.
 * - Motion: level `refined`, calm and soft. The hero's words are there at first
 *   paint and only its photo drifts a little as the page scrolls; the photo
 *   sections unmask, the fabric tiles and cards enter in turn, the rest blurs
 *   in. Header, footer and forms never move; reduced motion stops it all.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const DUHA_KEY = "duha";
export const RADIUS = 14;
/** The packshots' paper: one pale lilac-grey for all twelve, the product stage. */
export const STAGE_PAPER = "#ece8ef";

export const THEME = {
  palette: ["#f5f3f7", "#ebe4ef", "#e9c77b", "#6a3a6e"],
  colors: {
    primary: "#6a3a6e",
    secondary: "#ebe4ef",
    background: "#f5f3f7",
    foreground: "#2a2230",
    muted: "#5d5464",
    border: "#ddd4e2",
    accent: "#e9c77b",
  },
  fonts: { heading: "Scheherazade New", body: "Harmattan" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "3:4", fit: "cover", background: STAGE_PAPER },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo (a phone reads them
  // best), the buy box on the linen shelf, the reviews on the linen band.
  productPage: {
    thumbs: "bottom",
    surface: "shelf",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("أطقم أخرى قد تعجبك", "More sets you may like") },
  },
  // The library grids' card: a full-width outline button under the name, unlike its gallery neighbours by sortOrder
  // (Vella classic, Mawja quiet).
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
