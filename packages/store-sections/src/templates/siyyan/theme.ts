/**
 * Siyyan's tokens (`siyyan`, an alternate template of the `womens-boutique`
 * niche: women's matching sets and co-ords, blouses and everyday tops, and the
 * trousers and long skirts that go with them; a Liquid theme on the kit;
 * ROADMAP F-148i, spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md`
 * §1.3 and §3, wave W2).
 *
 * Concept: two of a kind. A set is two pieces cut from one cloth, and a
 * co-ords boutique sells it whole and piece by piece. So the page is built in
 * pairs: the hero is two halves (a saffron colour block with the words, the
 * rail of sets beside it), the signature section shows a set as its top plus
 * its bottom, and the footer closes on two halves. The name, سيّان, means "the
 * two are alike": a word no shop of the trade writes in its copy.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, from a dressmaker's table rather than a beauty counter:
 *   pattern-paper blue-grey `#e9edf0` (page: the cool grey-blue of tissue
 *   pattern paper and a plaster studio wall), saffron thread `#83560a`
 *   (primary: the hero's colour half, buttons, links, the "+" between the
 *   pieces and the footer's brand half; white on it 5.9:1, on the page 4.8:1),
 *   cool white `#f6f8fa` (the shelf: card panels and soft bands), deep ink
 *   `#1e2330` (text and the footer's link half), slate `#4a5160` (muted, 6.6:1
 *   on the page), a pattern-paper line `#c9d1d9`. Dusty rose `#c98f9a` is the
 *   accent for the photos only (the kit draws none). The garments bring their
 *   own soft colours (sage, navy, ivory, rose, sky, oat).
 * - Type: Aref Ruqaa for headings, the quick ruqaa hand a dressmaker writes
 *   on pattern paper, set large in the colour half and the footer only (never
 *   for product names: they stay in the body face); Zain for names, prices and
 *   text, clean and quick on a phone. No letter-spacing or uppercase.
 * - Shape: 14px corners, soft like a pressed hem; pills only for small labels.
 * - Layout (phone first, then a computer):
 *
 *     [ bar header: name .... sets · blouses · tops   search ♡ bag ]
 *     ┌──────── saffron half ────────┬──────── photo half ────────┐  1 hero: split, the photo fills its half;
 *     │ Sets, blouses and tops       │  the ash rail of sets on   │    on a phone the photo comes first, then
 *     │ line                         │  wooden hangers            │    the saffron block with the words
 *     │ [Shop now]                   │                            │
 *     └──────────────────────────────┴────────────────────────────┘
 *     [tile][tile][tile][tile]  tall tiles, names on a soft fade    2 categories (a swipe row on a phone)
 *     ▭ ▭ ▭ ▭  newest, shelf cards on the cool-white band            3 the newest four, square white frames
 *     ┌ set laid flat ┐  heading                                     4 THE SET (signature): the whole set,
 *     │     4:5       │  [top] (+) [bottom]                           then its top + its bottom joined by a
 *     └───────────────┘  set name, price       [Shop the set]         "+" on the seam, then the set's button
 *     ═════ wide table of shirts laid flat ═════ [card]              5 banner: the words on a card over it
 *     ▭ ▭ ▭ ▭  most ordered (library grid)                           6 none of the newest four or the set's
 *     [ words | form ] on a soft rounded panel                       7 newsletter, last
 *     [ saffron half: the name, large | ink half: pages, contact ]   the two-halves footer
 *
 *   Text starts at the start edge everywhere (a boutique, not a poster);
 *   nothing is numbered (nothing here is a sequence).
 * - Product stage: 1:1 contain on white (the packshots are square white flat
 *   lays), shown whole in square frames on shelf cards, so a long shirt and a
 *   wide trouser keep the same scale side by side.
 * - Motion: level `refined` (F-148a). The hero is on screen at first paint and
 *   its photo drifts a little; photo sections unmask, the rest blurs in; the
 *   header, footer and forms never move. Calm, like the trade.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - First draft was a warm ivory page with a rose-and-wine serif look, the
 *   women's-boutique default and the "cream + serif" tell (and close to Jouri,
 *   the niche's primary: wine on blush). It is now cool pattern-paper grey with
 *   a saffron primary: no fashion theme has an ochre primary or a blue-grey page.
 * - The signature began as a lookbook strip of three outfits; it is now the
 *   set and its two pieces, which is how these shops actually sell (the set,
 *   or each piece on its own) and uses the store's own products, not photos.
 * - No eyebrow over every heading, no middle-dot strings, no arrows on
 *   buttons, no numbered markers.
 * - Reem Kufi was the first heading face: Burum (kidswear, W2) took Reem Kufi
 *   over Zain first, and Burum's main card is the shelf card with tall frames.
 *   Siyyan now writes in Aref Ruqaa (no fashion theme sets it) and its main
 *   card is the shelf card with square frames (the packshots' own shape).
 * - A category row and a letter newsletter were planned too; the row would
 *   repeat the set's products in a 12-product catalogue and the letter is
 *   Duha's, so the home is seven sections and the newsletter sits beside its
 *   words on a soft panel.
 *
 * Why it is none of the fashion themes (spec §3.1, checked in siyyan.test.ts):
 * the bar header with its own two-halves footer (`sections/footer.ts`; every
 * kit header+footer pair is taken in fashion); the split hero on the brand
 * colour, bled and filled (Sitara arches it on the shelf, Fashion Warm panels
 * it, Mawja bleeds it on the page); the shelf card with square frames
 * (Burum's are tall, Fashion Bold's keep the stage); Aref Ruqaa over Zain (no
 * fashion theme sets Aref Ruqaa; Burum, the only one with Zain, heads it with
 * Reem Kufi); a saffron primary on a blue-grey page; and its own home order
 * with the set section (Duha's fabric tiles and Burum's age strip are theirs). Jouri, the niche's primary, is a full-bleed centred photo
 * hero in wine on blush, El Messiri, a quiet-card catalogue: Siyyan shares
 * none of it.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const SIYYAN_KEY = "siyyan";
export const RADIUS = 14;

export const THEME = {
  palette: ["#e9edf0", "#f6f8fa", "#83560a", "#1e2330", "#c98f9a"],
  colors: {
    primary: "#83560a",
    secondary: "#f6f8fa",
    background: "#e9edf0",
    foreground: "#1e2330",
    muted: "#4a5160",
    border: "#c9d1d9",
    accent: "#c98f9a",
  },
  fonts: { heading: "Aref Ruqaa", body: "Zain" },
  radius: RADIUS,
  containerMaxWidth: 1360,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo (a row on a phone),
  // the buy box on the cool-white shelf, the reviews on the saffron band.
  productPage: {
    thumbs: "bottom",
    surface: "shelf",
    band: "brand",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع أخرى قد تعجبك", "More pieces you may like") },
  },
  // The library grids' card: outlined, unlike its gallery neighbours by sortOrder (Jouri classic, Dafa quiet).
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
