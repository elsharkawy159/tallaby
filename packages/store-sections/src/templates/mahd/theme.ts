/**
 * Mahd's tokens (`mahd`, «مهد», a cradle: the second alternate template of the
 * `kidswear` niche, a Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.3 and §2–§3,
 * wave W7).
 *
 * Concept: a calm nursery for the very first clothes. Fashion warm (the
 * niche's primary) is a warm family boutique; Burum (the first alternate) is a
 * joyful children's boutique bought by age, newborn to teens. Mahd serves the
 * third kidswear seller: the baby and toddler shop (0 to 4 years) that sells
 * bodysuits, rompers and sleepsuits, knitted sets, swaddles and muslins, soft
 * shoes and newborn gift sets. Its parents shop from a list (what a newborn
 * needs first), so the shop reads like the room it is for: tiny garments
 * folded on a wooden dresser, small hangers on a peg rail, muslins in a
 * basket, soft daylight. Never babies, people, hands or body forms.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, five tokens from a nursery at dusk: heather `#615e9e` (primary: a
 *   soft blue-violet, the colour of a nursery's evening; buttons, links,
 *   prices, the list's ticks; white on it 5.8:1, it on the page 5.3:1 and on
 *   the shelf 4.7:1), milk linen `#f7f4ee` (page: a warm, quiet white, not
 *   cream), oat `#ede6da` (shelf: the hero's panel, the list's band, the
 *   footer), night ink `#2b2a3d` (every word, 12.7:1 on the page) and dove
 *   grey `#5f5d6e` (muted, 5.8:1 on the page, 5.2:1 on the shelf). Birch
 *   `#d6b48a` is the accent (`--sf-sun`): the wooden peg on the list and the
 *   pegs of the footer's rail, never text. Packshots sit on one pale linen,
 *   `#f1ede5`, the product stage (4:5, the garment whole).
 * - Type: Tajawal for headings, a light, open sans that reads gentle at a
 *   large size and plain at a small one; Markazi Text for names, prices and
 *   text, a calm book face that reads like a handwritten list made neat. No
 *   letter-spacing or uppercase.
 * - Shape: radius 18, a soft corner (a folded blanket's), used on panels and
 *   the list card; photos sit in rounded frames. Container 1280.
 * - Layout (phone first, then a computer):
 *
 *     ┌ minimal header: menu · NAME · cart ─────────────────────────┐
 *     │ ░ oat panel ░  BODYSUITS, ROMPERS   ┌──────────┐ ◯          │   1 hero: split on the oat panel, the photo
 *     │                AND KNITTED SETS     │ dresser  │            │     on a linen stage with a heather moon
 *     │ ◯ ◯ ◯ ◯ ◯ ◯  six kinds in rings, names under                 │   2 categories: ringed circles, a rail on phones
 *     │ ▯ ▯ ▯ ▯  newest: oat shelf cards, the garment on linen        │   3 the newest four, shelf cards on the 4:5 stage
 *     │ ┌ basket of muslins ┐ ┌── peg ──┐                            │   4 THE FIRST LIST (signature): a paper card
 *     │ │                   │ │ ✓ bodysuits      → Bodysuits         │     clipped by a wooden peg over a photo,
 *     │ └───────────────────┘ │ ✓ swaddles …     → Swaddles          │     each row a kind, each row a category
 *     │ swaddles, three across (library row)                         │   5 the 4th category (swaddles)
 *     │ ⊕ wide photo: tiny clothes on a peg rail, a card over it ⊕   │   6 photo-led break
 *     │ more new in (library grid, 4)                                │   7 the next four newest
 *     │ a letter to parents on oat, then the peg-rail footer         │   8 newsletter
 *     └──────────────────────────────────────────────────────────────┘
 * - The one signature moment: the first list (`sections/first-list.ts`), a
 *   paper card with a stitched edge, clipped at its top by a birch peg and
 *   laid over a photo of muslins in a basket. Each row is a kind of garment
 *   the seller names, ticked in heather, and opens the Nth category the
 *   seller picks (the store's own by default), so it is kept on apply. It
 *   claims nothing: no age range, no fabric, no count.
 * - The theme's own footer (`sections/footer.ts`): a birch peg rail across its
 *   top edge, everything centred under it on the oat colour.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The first page was pastel pink and baby blue: the generic "baby shop"
 *   tell, and Burum's butter and rose. The pastels went; one heather and a
 *   birch on linen hold the page, which is how a quiet nursery looks.
 * - The signature began as an age strip: that is Burum's. The list is the
 *   baby shop's own: parents of a newborn shop from a list, not by age.
 * - No stars, stickers, clouds or toys; no eyebrows over every heading; no
 *   arrows on buttons.
 *
 * Why it is none of the fashion and kids themes (spec §3.1, checked in
 * mahd.test.ts): the minimal header over its own peg-rail footer (no theme
 * has that footer); a split hero on the oat panel with the photo on a stage
 * (no theme sets the stage shape); shelf cards on a 4:5 stage (every literal
 * card and ratio pair is taken in fashion and kids, so the axis is the card
 * and the frame it draws: no theme sets an oat shelf panel around a 4:5
 * stage); Tajawal over Markazi Text (no theme sets either in those roles); a heather at least 20 ΔE from every other
 * primary, on its own page colour; and its own home order with the first
 * list, which only this theme has.
 *
 * Motion: `motionLevel: "refined"` (index.ts), calm. The hero's words fade as
 * it leaves, the list's heading rises word by word and its rows enter in
 * turn, the peg-rail photo drifts a little; the rest blurs or unmasks in.
 * Reduced motion is honoured by the platform. No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const MAHD_KEY = "mahd";
export const RADIUS = 18;
/** The one linen every packshot is shot on (`.editions-inbox/16-alternates/kidswear-mahd/PROMPTS.md`). */
export const STAGE_LINEN = "#f1ede5";

export const THEME = {
  palette: ["#f7f4ee", "#ede6da", "#615e9e", "#2b2a3d", "#d6b48a"],
  colors: {
    primary: "#615e9e",
    secondary: "#ede6da",
    background: "#f7f4ee",
    foreground: "#2b2a3d",
    muted: "#5f5d6e",
    border: "#e2dbcf",
    accent: "#d6b48a",
  },
  fonts: { heading: "Tajawal", body: "Markazi Text" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  // 4:5 packshots on the pale linen, shown whole (contain) on the same linen, inside the shelf card's oat panel.
  productStage: { ratio: "4:5", fit: "contain", background: STAGE_LINEN },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, the buy box on the oat
  // shelf, the reviews on the page colour.
  productPage: {
    thumbs: "side",
    surface: "shelf",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع أخرى للرضّع", "More baby pieces") },
  },
  // The library grids' card: quiet, so they differ from the main grid's shelf cards.
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
