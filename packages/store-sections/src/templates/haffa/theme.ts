/**
 * Haffa's tokens (`haffa`, an alternate template of the `pants-jeans` niche:
 * jeans in every cut, wide-leg trousers, cargo trousers and chinos; a Liquid
 * theme on the kit; ROADMAP F-148i, spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.3 and §3, wave
 * W2).
 *
 * Concept: the selvedge. Good denim is woven with a finished edge, the
 * selvedge, and its coloured thread shows when a hem is turned up. A jeans
 * shop's whole talk is the cut (slim, straight, wide, cargo) and the wash, so
 * the page is a cutter's chart on light-wash denim: one green selvedge thread
 * runs through it (the buttons, the links, the turned-up cuff of every drawn
 * cut and the footer's top edge), the cuts are drawn as flat technical
 * drawings, and the photos are stacks and walls of folded jeans. The name,
 * حافّة, is that finished edge of the cloth.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, from the cloth itself: light-wash denim `#d8e0ea` (page: the
 *   blue-grey of a faded jean), bleached denim `#eef2f7` (the shelf: card
 *   panels and soft bands), selvedge green `#2c6417` (primary: the selvedge
 *   thread; buttons, links, the cuff line in the drawings, the footer edge;
 *   white on it 7.1:1, on the page 5.4:1), raw indigo `#121a30` (text, the
 *   drawings and the footer: unwashed denim), indigo slate `#3b4660` (muted,
 *   7.1:1 on the page), a seam line `#b7c3d3`. Copper `#b06a3b`, the rivet, is
 *   the accent for the photos only (the kit draws none). The jeans bring every
 *   wash from light blue to raw indigo and black.
 * - Type: Cairo at its heaviest for headings, short and square like a size
 *   stamp on a waistband patch; IBM Plex Sans Arabic for names, prices and
 *   text, the engineered face of a spec sheet (tabular figures for prices). No
 *   letter-spacing or uppercase.
 * - Shape: 6px corners, a stitched-down hem, not a pillow; pills only for small
 *   labels.
 * - Layout (phone first, then a computer):
 *
 *     [ bar header: name .... slim · straight · wide · cargo   search ♡ bag ]
 *     ┌─────── words ────────┬ tall photo ┬ featured jeans ┐  1 hero: a bento, the words on the bleached cell, a
 *     │ Jeans in every cut   │ column of  │  [photo]  name │    tall stack of folded jeans by wash, the featured
 *     │ line   [Shop now]    │ folded     ├───────────────┤    product, and a green cell naming the cuts
 *     │                      │ jeans      │ green: 4 cuts  │    (on a phone: words, photo, then the two cells)
 *     └──────────────────────┴────────────┴───────────────┘
 *     [▢ name][▢ name][▢ name][▢ name] square tiles, names on   2 categories (a swipe row on a phone)
 *     ▭ ▭ ▭ ▭  newest, framed cards with square frames          3 the newest four
 *     │ slim │ straight │ wide │ cargo │   THE CUT CHART          4 the signature: each cut drawn flat, standing on
 *     │  /\  │   /\     │  /\  │  /\   │   drawings on a baseline   one line, its green cuff, a hem measure; under
 *     │ name, line, one pair of this cut │                          each, its name, line and one product of the cut
 *     ┌ green panel: words ┐[ the denim wall rising out ]         5 banner (inset): the photo-led break
 *     ▭ ▭ ▭ ▭  most ordered (library grid)                        6 none of the newest four or the chart's
 *     ┌──── photo of turned-up hems ────┐  a paper card on it     7 newsletter (banner), last
 *     ══ selvedge edge ══ raw indigo footer: name | pages | contact
 *
 *   Text starts at the start edge everywhere (a workshop, not a poster);
 *   nothing is numbered (the cuts are kinds, not steps).
 * - Product stage: 1:1 contain on white (the packshots are square white flat
 *   lays of the whole pair, front view), so a skinny and a wide leg keep the
 *   same scale and their shapes can be compared.
 * - Motion: level `refined` (F-148a). The hero is on screen at first paint;
 *   the drawings of the chart rise in turn, as if stood up on the line; photo
 *   sections unmask, the rest blurs in; the header, footer and forms never
 *   move.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - First idea was raw indigo as the brand colour on white: the obvious jeans
 *   palette, and three fashion themes already have a blue primary (Zay, Alwan
 *   (Fashion Bold, the niche's primary), Sports Luxe). The indigo moved into
 *   the text and the footer, the page became light-wash denim, and the brand
 *   is the selvedge thread: no fashion theme has a green primary in the
 *   90–120° family, and none a denim-blue page.
 * - The signature began as a row of wash swatches; Sibgha already sells by
 *   colour chips, and Burum draws garments in tiles. The cut chart draws
 *   technical flats on one baseline with a hem measure, and pairs each cut
 *   with one of the store's own products: it answers the trade's first
 *   question (which cut is which) and sells at the same time.
 * - Cairo Black for headings over a bookish serif: the trade is workwear, and
 *   a heavy square sans reads like a size stamp. No serif, no script.
 * - No eyebrow over every heading, no middle-dot strings in the page copy, no
 *   arrows on buttons, no numbered markers.
 *
 * Why it is none of the fashion themes (spec §3.1, checked in haffa.test.ts):
 * the bar header with its own selvedge footer (`sections/footer.ts`; every kit
 * header+footer pair is taken in fashion); the bento hero with a featured
 * product (Zay is a collage, Alwan a ticket, nobody a bento); the framed card
 * with square frames (Tiraz frames tall, Streetwear frames the stage); Cairo
 * over IBM Plex Sans Arabic (Cairo is only Tiraz's body face, IBM Plex only
 * a body face); a green primary at 104° on a light-wash denim page; and its own
 * home order with the cut chart. Alwan, the niche's primary, is a navy ticket
 * hero on white, Lalezar, shelf cards: Haffa shares none of it.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const HAFFA_KEY = "haffa";
export const RADIUS = 6;

export const THEME = {
  palette: ["#d8e0ea", "#eef2f7", "#2c6417", "#121a30", "#b06a3b"],
  colors: {
    primary: "#2c6417",
    secondary: "#eef2f7",
    background: "#d8e0ea",
    foreground: "#121a30",
    muted: "#3b4660",
    border: "#b7c3d3",
    accent: "#b06a3b",
  },
  fonts: { heading: "Cairo", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1400,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): the photos at the end with their thumbs beside
  // them, the buy box flat on the page, an outlined buy button, the reviews on the plain paper.
  productPage: {
    gallery: "end",
    thumbs: "side",
    surface: "flat",
    button: "outline",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قصّات أخرى قد تعجبك", "More cuts you may like") },
  },
  // The library grids' card: framed, unlike its fashion neighbours (Alwan compact, Fashion Warm icon, Burum outline).
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
