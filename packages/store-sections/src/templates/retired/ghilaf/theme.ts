/**
 * Ghilaf's tokens (`ghilaf`, an alternate template of the `phone-cases` niche,
 * a Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.2, wave W4, and §3).
 *
 * Concept: the case wall of a phone-accessory kiosk, made collectible. Four of
 * our stores saved this niche: clear, silicone, printed and magnetic cases,
 * screen and camera protectors, straps, charms and grips, bought by young
 * shoppers who arrive from TikTok and Instagram on a phone. They shop the way
 * the kiosk is laid out: first "which phone do you have?", then the colour or
 * the print. The niche's primary, Volt, is an electric-blue tech catalogue; the
 * electronics and mobile themes are blue, teal, crimson or near-black on white.
 * Ghilaf is the opposite: a berry-and-sherbet sticker sheet. The name is
 * «غلاف», a cover: a case word, never a word of the copy (the copy says «جراب»).
 *
 * Design plan (frontend-design pass 1):
 * - Colour, five tokens from a sticker sheet: berry `#8a1c7c` (primary: links,
 *   prices, buttons, the footer sheet; white on it 8.3:1), aubergine ink
 *   `#2a1024`, bubble milk `#fdf6fa` (page: a pink-tinted white, not cream and
 *   not grey), candy `#f6e3ef` (shelf: the finder tiles and the soft bands),
 *   plum grey `#6b4561` (muted, 7.5:1 on the page, 6.5:1 on candy). Lemon sherbet
 *   `#ffe066` is the accent for the hero sticker, the first phone outline and
 *   the footer's die-cut shapes only, never text. Packshots sit whole on white,
 *   3:4, in a white window on the page: cases stand tall.
 * - Type: Baloo Bhaijaan 2 for headings, round and bouncy like a sticker's
 *   letters (a display face: headings only); Tajawal for body, prices and
 *   labels, open and even at small sizes on a phone. No letter-spacing or
 *   uppercase on Arabic.
 * - Shape: 22px corners, the soft edge of a silicone case. Container 1320.
 * - Layout (phone first, then a computer):
 *
 *     ┌ eyebrow pill ────────────────────────────┐   1 hero: editorial `poster`: the eyebrow, a wide flat
 *     │ ┌ wide flat lay of cases ──────────(sticker)│     lay of cases with a round lemon sticker on its edge
 *     │ └───────────────────────────────────────┘ │     (clear, prints, colours), then the giant heading
 *     │ GIANT HEADING            line + button     │     beside the line and the button
 *     │ ▮ ▮ ▮ ▮ ▮ ▮ ▮  tall category tiles, names on cards (rail on a phone)   2 categories
 *     │ new in: ▯ ▯ ▯ ▯ centred cards, 3:4 white window, outlined pills         3 the newest four
 *     │ PICK YOUR PHONE  [▯ tall][▯ compact][▭ fold] │ photo │                4 THE FINDER (signature): phone
 *     │ (chips: the seller's model categories)       │       │                  outlines drawn in CSS, each a link
 *     │ straps row (library, 3 across)                                         5 one category in a row
 *     │ ███ berry panel with words ██ photo rising out of it                   6 banner (photo-led break)
 *     │ more new in (library grid, 4)                                          7 the next four newest
 *     │ newsletter: words beside the form on a light berry card                8 newsletter, then the sticker footer
 *     └──────────────────────────────────────────────────────────
 *   Text is start-aligned everywhere; only the finder's tiles are centred, as
 *   objects on a shelf.
 * - The one signature moment: "Pick your phone" (`sections/finder.ts`), a
 *   bespoke section: tiles with a phone outline drawn in CSS (tall, compact,
 *   an open foldable), each the seller's label and a link to the Nth category
 *   the seller picked, plus optional chips of model categories and a photo of
 *   cases beside them. The outlines are the store's identity: plain case
 *   backs with one round opening, never a real model's camera layout.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The page began on pure white like every electronics sibling; bubble milk
 *   `#fdf6fa` is warm-pink, so the white packshot windows read as stickers on
 *   a sheet.
 * - The finder began as a row of text chips (the model list every case shop
 *   has); drawn phone shapes that tilt on hover make it the store's toy.
 * - The hero began as a full photo with the words on it (Kabl, Arena,
 *   TechHub); the poster keeps the heading off the photo, giant, with one
 *   sticker on the photo's edge, which no mobile theme has.
 * - No eyebrows over every heading (only the hero's), no middle-dot meta
 *   strings, no arrows on buttons, no numbers: the tiles are not a sequence.
 *
 * Why it is none of the electronics and mobile-accessories themes (spec
 * §3.1, checked in ghilaf.test.ts): the centred header with its own sticker
 * footer (no theme has that footer); the editorial `poster` hero (none of them
 * has an editorial hero; Taqa, this wave's chargers theme, has the `inline`
 * one); `centered` cards on a 3:4 portrait window (TechHub and Zaki have
 * centred cards on a square stage; Ishara and Taqa other portrait cards); Baloo Bhaijaan 2
 * over Tajawal (no theme of the two industries sets Baloo; Saa alone uses
 * Tajawal, as its heading too, and every approved body face is taken by some
 * sibling, so the pair, not the body face, is what differs); a berry
 * primary (hue 308°) on a pink-white page (the others are blue, teal, crimson,
 * violet, copper or near-black on white or grey); and its own home order with
 * the finder, which only this theme has.
 *
 * Motion: `motionLevel: "refined"` (index.ts), not cinematic: the shoppers are
 * on a phone, often on a slow connection, and sticky steps or layered
 * parallax would slow the walk from the hero to a case. The hero is on screen
 * at first paint; the photo sections unmask, headings and lines blur in, the
 * finder's heading rises word by word, the banner drifts. Reduced motion is
 * honoured by the platform. No React here.
 */
import { L } from "../../../designs/_kit";
import type { ThemeSpec } from "../../kit/theme";

export const GHILAF_KEY = "ghilaf";
export const RADIUS = 22;
/** The paper every packshot is shot on and the stage it sits on. */
export const STAGE_PAPER = "#ffffff";

export const THEME = {
  palette: ["#fdf6fa", "#f6e3ef", "#8a1c7c", "#2a1024", "#ffe066"],
  colors: {
    primary: "#8a1c7c",
    secondary: "#f6e3ef",
    background: "#fdf6fa",
    foreground: "#2a1024",
    muted: "#6b4561",
    border: "#ecd3e3",
    accent: "#ffe066",
  },
  fonts: { heading: "Baloo Bhaijaan 2", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  // Cases, glass and straps whole on white: contain on an upright 3:4 frame with a little air.
  productStage: { ratio: "3:4", fit: "contain", background: STAGE_PAPER, padding: 14 },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo (a phone-first page),
  // the buy box on a card, the reviews on the candy band.
  productPage: {
    thumbs: "bottom",
    surface: "card",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  // The library grids' card: a playful look's card (card-styles.ts: warm or playful → icon or outline).
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
