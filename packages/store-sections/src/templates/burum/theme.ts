/**
 * Burum's tokens (`burum`, «برعم», a bud: an alternate template of the
 * kidswear niche, a Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md`, §1.3 and §3).
 *
 * Concept: a calm, joyful children's boutique, the opposite of a toy shop.
 * Little clothes are bought by age first and by kind second, by a parent on a
 * phone, so the shop opens on its words (sets, pyjamas, dresses, set in big
 * rounded type with two small photos of folded knits tucked into the line)
 * and its one memorable moment is the AGE STRIP (`sections/ages.ts`): four
 * tall arched tiles in soft nursery colours, newborn to teens, each with a
 * small garment drawing that grows from tile to tile like marks on a height
 * chart. The labels and links are the seller's settings; the strip claims no
 * age range of its own. Everything around it stays quiet: petal page, butter
 * shelves, eucalyptus buttons, folded clothes on birch.
 *
 * Design plan (written with the frontend-design skill, reviewed against the
 * generic defaults before building):
 * - Colour, five tokens and one photo accent:
 *   petal milk `#fcf6f3` (page), butter oat `#f6ecd0` (the shelf behind the
 *   cards and the soft bands), eucalyptus `#1f6b5b` (buttons, links, prices,
 *   the hem footer: white on it 6.3:1, it on the page 5.9:1, on butter 5.4:1),
 *   slate ink `#1f2e33`, muted slate `#56636a` (5.2:1 on butter), a warm
 *   line `#eadbd3`; dusty rose `#e8b4a8` lives only in the photos and the age
 *   tiles. Reviewed: no primary-colour toy-store red, yellow and blue, no
 *   cream-and-terracotta default, no black-and-acid; a nursery palette with
 *   one grown-up green to hold it.
 * - Type: Reem Kufi headings, a geometric kufi with round counters that reads
 *   friendly without the bounce of a "kids" display face (no fashion theme
 *   uses it), over Zain, a clean modern Arabic sans for names and prices. No
 *   letter-spacing or uppercase.
 * - Layout (phone first):
 *
 *     [ centred logo header, wishlist ]
 *     SETS, PYJAMAS (pill) AND DRESSES (pill) FOR LITTLE ONES   <- type hero
 *     line + button            | chips: sets / pyjamas / dresses / tees
 *     [tile][tile][tile][tile]  categories, tall, names under (a rail on phones)
 *     [shelf card x4]           newest, white tall frames on butter panels
 *     ( ) ( ) ( ) ( )           AGE STRIP: arched tiles, the garment grows
 *     [====== the rail of tiny garments, 21:9 ======]  banner, drifts
 *     [carousel: one category, three across]
 *     [story: the open birch wardrobe | words]
 *     [products grid: the most ordered]
 *     [newsletter strip on the brand tint]
 *     ~~~~~ scalloped hem ~~~~~  HEM FOOTER on eucalyptus
 *
 *   Text starts at the reading edge (right in Arabic); the hero, the strip and
 *   the section heads of the grids are centred.
 * - Principles: one bold thing (the strip); round shapes only where a child's
 *   world has them (arches, the scalloped blanket hem, pill photos); 14px
 *   corners elsewhere; no stickers, badges, stars, mascots or confetti.
 * - Product stage: 1:1 contain on white (the packshots are white flat lays),
 *   shown in a tall 3:4 white frame on a butter shelf panel, so every outfit
 *   shows whole and clothing reads at its height.
 * - Motion, level `refined` (F-148a): the hero's words fade as it leaves, the
 *   age tiles scale in one after another (growing), the wide rail and the
 *   wardrobe unmask and drift, the newsletter unmasks; the rest blurs in. Nothing moves in the header,
 *   footer or forms; reduced motion turns it all off.
 *
 * Why it is none of its fashion siblings (spec §3.1, checked in burum.test.ts):
 * the only fashion theme with the centred header over its own scalloped hem
 * footer, the editorial hero in its `inline` layout (words with photos in the
 * line), shelf cards with a tall photo, the Reem Kufi + Zain pair, a
 * eucalyptus primary (no fashion theme's primary is in its hue family) on a
 * petal page, and the age strip in its home. The niche's primary, Fashion warm
 * (Amiri, a minimal header, the line footer, a split hero, centred cards), is
 * an older, warmer look; Burum is cooler, rounder and type-led.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const BURUM_KEY = "burum";
export const RADIUS = 14;

export const THEME = {
  palette: ["#fcf6f3", "#f6ecd0", "#e8b4a8", "#1f6b5b"],
  colors: {
    primary: "#1f6b5b",
    secondary: "#f6ecd0",
    background: "#fcf6f3",
    foreground: "#1f2e33",
    muted: "#56636a",
    border: "#eadbd3",
    accent: "#e8b4a8",
  },
  fonts: { heading: "Reem Kufi", body: "Zain" },
  radius: RADIUS,
  containerMaxWidth: 1240,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, the buy box on a card,
  // the reviews on the butter band.
  productPage: {
    thumbs: "side",
    surface: "card",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع أخرى للصغار", "More for little ones") },
  },
  // The library grids' card: an outlined card, so they differ from the main grid's shelf panels.
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
