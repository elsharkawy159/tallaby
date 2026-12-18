/**
 * Khuzama's tokens (`khuzama`, the second alternate template of the
 * `womens-boutique` niche, a Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §2–§3, wave W7).
 *
 * Concept: the small Instagram boutique, made editorial. Jouri (the niche's
 * primary) is a wine-and-blush catalogue; Siyyan (the first alternate) sells
 * matching sets in pairs. Khuzama serves the third women's boutique: one
 * owner, a rail of blouses, tops and dresses that changes every week, and a
 * page that should look as simple as the shop's own feed (the owner's
 * Romana / janelle-eg.com direction, store-templates
 * `references/simple-boutique.md`: split hero, one strong grid, the founder's
 * story, a brand-colour close). The name, «خُزامى», is lavender: the dried
 * sprig a boutique lays beside a folded blouse in its photos, never a word of
 * the theme's own copy.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, from a boutique's wall and a dried bunch on its counter:
 *   rose-hip berry `#a01e62` (primary: buttons, prices, the week's rail
 *   accents and the arched footer; white on it 7.3:1, it on the page 6.6:1
 *   and on the shelf 5.6:1), petal white `#f8f1f3` (page: a plaster wall with
 *   a breath of pink, not cream and not white), rose mist `#efdbe3` (shelf:
 *   the hero's words half, the founder's band, the note card), berry ink
 *   `#2a1420` (text), mauve grey `#6b4a5a` (muted, 6.9:1 on the page, 5.8:1
 *   on the shelf), a petal line `#e4c9d4`. Dried lavender `#9d8fc2` is the
 *   accent (`--sf-sun`): the dot of each occasion chip, and the photos' own
 *   sprigs; never text. Packshots sit on white, the product stage.
 * - Type: Almarai for headings, set big and heavy (800) like a fashion
 *   magazine's display sans, so the page reads editorial without a serif;
 *   Noto Sans Arabic for names, prices and text, calm and open on a phone.
 *   No letter-spacing or uppercase.
 * - Shape: radius 6, a soft-cut swing tag; pills only for the chips.
 * - Layout (phone first, then a computer):
 *
 *     [ centred header: menu ·  NAME  · search ♡ bag ]
 *     ┌──── rose mist half ────┬──── petal page half ────┐   1 hero: split, the words on the soft half,
 *     │ Blouses, dresses and   │   ┌──────────────┐      │     one blouse on a wooden hanger on a
 *     │ tops   line  [Shop]    │   │  square photo │      │     rounded square stage (Romana's split)
 *     └────────────────────────┴───┴──────────────┴──────┘
 *     ▯ ▯ ▯ ▯ ▯  five tall tiles, the names on small cards      2 categories (a swipe row on a phone)
 *     ▦ ▦ ▦ ▦  the newest four, names on the photo                3 main grid: overlay cards, square photos
 *     NEW THIS WEEK (huge)                  Everything new        4 THE WEEK'S RAIL (signature): a huge
 *     Shop by occasion: (•work) (•every day) (•occasions) …        heading, the occasion chips, then one
 *     ┌ tall photo ┐ ▯ ▯ ▯ ▯ → (swipe)                              tall photo with the seller's note
 *     └[ note card ]┘  tall editorial cards: name, price             pinned over its foot, then tall cards
 *     [ flat-lay photo | the founder's story ] on rose mist      5 story: the founder (photo-led break)
 *     ▭ ▭ ▭  one category, three across (library)                6 skirts and trousers
 *     ═══ the boutique rail by a window ═══ [card]                 7 banner (photo-led break)
 *     ▭ ▭ ▭ ▭  most ordered (library grid)                         8 none of the others' products
 *     HUGE heading + form on the light brand tint                 9 newsletter, last
 *     ╭──────────── berry arch: NAME, pages, contact ────────────╮  the arched footer
 *
 *   Text starts at the start edge everywhere but the centred header and the
 *   footer (a shop sign); nothing is numbered (nothing here is a sequence).
 * - Product stage: 1:1 cover on white: the packshots are square white
 *   photos of one garment on a wooden hanger, the garment in the upper three
 *   quarters, so the overlay card's name sits on white below it.
 * - Motion: level `refined` (F-148a). The hero is on screen at first paint
 *   and its photo drifts a little; the week's rail is the one bold moment
 *   (its heading rises word by word, its tall photo drifts); photo sections
 *   unmask, the rest blurs in; the header, footer and forms never move.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The first draft was blush and wine with a serif display: Romana's look,
 *   and Jouri's (wine on blush, El Messiri). The primary moved to a rose-hip
 *   berry (at least 20 ΔE from every fashion primary) and the display to a
 *   heavy sans, so the boutique reads as a magazine, not a wedding card.
 * - A lavender page was tried for the name: Duha (pyjamas) owns the lilac
 *   page. The lavender stays an accent, in the chips and the photos.
 * - The signature began as an occasion board; Hindam (menswear) has one. The
 *   rail is a lookbook spread of the newest pieces with the seller's own note,
 *   the way these shops post their week; the occasions shrink to chips.
 * - No eyebrow over every heading, no middle-dot strings, no arrows on
 *   buttons, no numbered markers.
 *
 * Why it is none of the fashion themes (spec §3.1, checked in khuzama.test.ts):
 * the centred header with its own arched footer (every kit header and footer
 * pair is taken in fashion); a split hero on the soft colour with the photo on
 * a stage (no fashion theme sets the stage shape); overlay cards on a square
 * photo (Hindam's overlay cards are tall); Almarai over Noto Sans Arabic (no
 * fashion theme heads with Almarai); a berry primary at least 20 ΔE from every
 * other on its own petal page; and its own home order with the week's rail.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const KHUZAMA_KEY = "khuzama";
export const RADIUS = 6;

export const THEME = {
  palette: ["#f8f1f3", "#efdbe3", "#a01e62", "#2a1420", "#9d8fc2"],
  colors: {
    primary: "#a01e62",
    secondary: "#efdbe3",
    background: "#f8f1f3",
    foreground: "#2a1420",
    muted: "#6b4a5a",
    border: "#e4c9d4",
    accent: "#9d8fc2",
  },
  fonts: { heading: "Almarai", body: "Noto Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1400,
  productStage: { ratio: "1:1", fit: "cover", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo on a computer, the buy
  // box on the rose-mist shelf, the reviews on the soft band.
  productPage: {
    thumbs: "side",
    surface: "shelf",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع أخرى من المتجر", "More pieces from the shop") },
  },
  // The library grids' card: editorial (luxe), unlike its gallery neighbours by sortOrder (Siyyan outline, Dafa quiet).
  card: "editorial",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
