/**
 * Sinnara's tokens (`sinnara`, an alternate template of the
 * `crochet-embroidery` niche, a Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §2, §3, wave W6).
 *
 * Concept: the yarn-and-hoop workbench. Five of our stores saved the crochet
 * and embroidery niche: crochet bags, crochet toys, blankets, crochet tops,
 * embroidered hoops and tote bags, embroidery kits, yarn and hooks. A crochet
 * shopper looks at two things before a piece: the stitch and the colour of
 * the yarn. The niche's primary, Tawla (`tawla`), is a linen cupboard: white
 * paper, indigo, big editorial words beside a runner photo. Sinnara is the
 * maker's table instead: the first screen is a round photo held in a wooden
 * embroidery hoop with its brass clasp and a running stitch around it, the
 * categories sit in rings like small hoops, and the one memorable thing after
 * the hero is a yarn shade card: the colours the seller works with, wound on
 * a card, each named, beside a basket of yarn. The name is «صنّارة», the
 * crochet hook: a word of no kit section and of none of the copy.
 *
 * Design plan (frontend-design pass 1, revised in pass 2):
 * - Colour, six tokens from a granny-square blanket: olive `#4f5a1e`
 *   (primary: buttons, links, prices, the stitch ring, the story band; white
 *   on it 7.4:1), olive ink `#2a2d1c`, cotton blush `#fcf3f1` (page: a
 *   pink-white like undyed cotton, never cream), rose dust `#f5e1dc` (shelf:
 *   the yarn card band, the newsletter card, the buy box), warm grey
 *   `#59584a` (muted, at least 5.5:1 on the page and the shelf) and
 *   marigold `#e3a23a` (accent: the hoop's wood is mixed from it; marks
 *   only, never text). Packshots are white studio squares, shown whole on a
 *   3:4 white stage inside paper cards with a hairline.
 * - Type: Alexandria for headings, wide and round like chunky yarn, set
 *   bold; Cairo for body, prices and colour names, plain and open. No
 *   letter-spacing or uppercase.
 * - Shape: 14px corners, soft like a folded blanket; container 1280.
 * - Layout (phone first, then a computer):
 *
 *     ┌──────────────────────────────────────────────────┐   1 HOOP HERO (bespoke): the words, and a round photo
 *     │ heading, line, button          ╭─clasp─╮          │     in a wooden hoop with a metal clasp and a running
 *     │                               (  photo  )         │     stitch ring (on a phone the hoop comes first)
 *     │                                ╰───────╯          │
 *     │   ◯   ◯   ◯   ◯  /  ◯   ◯   ◯   ◯   rings          2 categories as rings, small hoops (a rail on a phone)
 *     │ new in: ▯ ▯ ▯ ▯ paper cards, white 3:4 stage         3 the newest four, category chips over them
 *     │ ░░ rose band ░ basket photo │ YARN SHADE CARD ░░    4 STITCH BOARD (signature): eight wound yarn colours the
 *     │                             │ ▬ white ▬ beige …      seller names, a note, links to the store's categories,
 *     │                             │ [bags] [toys] [..]     a button to ask about a colour (photo break)
 *     │ one category in a row (library, 3 across)           5 the store's 4th category (embroidered hoops)
 *     │ ████ olive half: words │ photo half (bag on chair)   6 story, two-tone (photo break)
 *     │ more new in (library grid, 4)                        7 the next four newest
 *     │ ( folded blankets photo │ sign-up card )             8 newsletter on a rose card, then the columns footer
 *     └──────────────────────────────────────────────────
 *   Text is start-aligned; the category names under the rings are centred.
 * - The one signature moment: the stitch board (`sections/stitch-board.ts`),
 *   a yarn shade card with up to eight wound skeins (a `color` setting each
 *   and a name beside it, never on it), a seller's note on how to order a
 *   colour, and links to the first categories of a `collection_list`, so it is
 *   kept on apply and links to the store's own categories. The hoop hero
 *   (`sections/hoop-hero.ts`) is the first screen's one moment.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The first page was cream with a terracotta button, the handmade default
 *   (and Sabat's and Fokhar's clay); cotton blush with olive and marigold is
 *   the classic granny-square palette, and stays away from kraft paper and
 *   the gift-wrap table (Buqja, built at the same time: plum `#5a2d5f`, Noto
 *   Kufi Arabic over Tajawal, a centred header with its ribbon footer, a
 *   split hero and shelf cards; Sinnara takes none of them).
 * - The hero began as a split with an arch photo; a hoop with a clasp and a
 *   running stitch is the one object every embroiderer owns, and no theme
 *   draws it.
 * - The colours began as round dots under the products; as wound skeins on
 *   a shade card they are what a yarn shop really shows, and they stand
 *   beside the basket photo, so the section is also the photo break.
 * - No eyebrows over every heading, no numbers (the shade card is not a
 *   sequence), no arrows on buttons, no promised lead times or custom work:
 *   the note says to ask, and the seller rewrites it.
 *
 * Why it is none of the handmade and books themes (spec §3.1, checked in
 * sinnara.test.ts against every handmade and books theme of the catalog):
 * the minimal header with the columns footer (no handmade or books theme
 * pairs them); a hoop hero (no theme has it); framed cards on the product
 * stage; Alexandria over Cairo (no handmade or books theme sets either); an
 * olive primary (hue 71°, at least 30° from every sibling: Kids Luxe 115°,
 * Wahag 22°, Fokhar 19°, Buqja 294°) on a blush page; and its own home order with the
 * stitch board, which only this theme has.
 *
 * Motion: `motionLevel: "refined"` (index.ts). The hero is on screen at first
 * paint; photo sections unmask, headings blur in, the stitch board's heading
 * rises word by word and its basket photo drifts a little. Nothing pins.
 * Reduced motion is honoured by the platform. No React.
 */
import { L } from "../../../designs/_kit";
import type { ThemeSpec } from "../../kit/theme";

export const SINNARA_KEY = "sinnara";
export const RADIUS = 14;
/** The white studio sweep every packshot is shot on, behind each photo while it loads. */
export const STAGE_PAPER = "#ffffff";

export const THEME = {
  palette: ["#fcf3f1", "#f5e1dc", "#4f5a1e", "#2a2d1c", "#e3a23a"],
  colors: {
    primary: "#4f5a1e",
    secondary: "#f5e1dc",
    background: "#fcf3f1",
    foreground: "#2a2d1c",
    muted: "#59584a",
    border: "#e9d3cd",
    accent: "#e3a23a",
  },
  fonts: { heading: "Alexandria", body: "Cairo" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  // White studio squares, each shown whole on a 3:4 white stage inside its paper card.
  productStage: { ratio: "3:4", fit: "contain", background: STAGE_PAPER, padding: 10 },
  motion: { reveal: true, hoverZoom: true },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the buy box on the rose
  // shelf, the reviews on the paper.
  productPage: {
    thumbs: "bottom",
    surface: "shelf",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع أخرى قد تعجبك", "You may also like") },
  },
  // The library grids' card: a round cart icon beside the price (warm shops).
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
