/**
 * Ishara's tokens (`ishara`, an alternate template of the `mobiles` niche, a
 * Liquid theme on the kit; ROADMAP F-148i, spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.2, §2 and §3,
 * wave W4). The niche's primary stays TechHub (`techhub`).
 *
 * Concept: the spec sheet. A phone shopper decides on numbers (screen,
 * storage, battery, camera) and on the finish, and checks them on the back
 * of the box before anything else. The theme is that box: a deep titanium
 * violet like a phone's anodised finish, a pale lilac-grey page like the
 * matte inner tray, phones standing upright on white, and one memorable
 * moment, the store's own phones side by side in a clean comparison table.
 * The name is «إشارة» (signal), what every phone lives on; it never appears
 * in the theme's own copy (the Liquid checks forbid it in section settings).
 *
 * Design plan (frontend-design pass 1):
 * - Colour, from an anodised finish and a matte box tray: titanium violet
 *   `#40266f` (primary: the hero band, the story half, the letter, buttons,
 *   links, prices; white on it 12.2:1), violet ink `#1a1525` (foreground),
 *   tray grey `#f3f2f6` (page: a cool lilac grey, never white, never cream),
 *   lilac shelf `#e6e3ee` (the sheet's phone columns, soft bands), slate
 *   lilac `#585169` (muted, checked on the page, the shelf and white in
 *   ishara.test.ts), hairline `#d6d2e0`. Lavender `#a995e0` is the accent,
 *   for the hero stage's circle and hairlines only, never text.
 *   Packshots stand upright at 3:4 on pure white, the product stage.
 * - Type: Almarai for headings, a clean geometric Arabic sans with a heavy
 *   800 that reads like a spec label; Noto Sans Arabic for body text and the
 *   sheet's row names, calm at small sizes. Tabular figures in the sheet. No
 *   letter-spacing or uppercase on Arabic.
 * - Shape: radius 16, the corner of a phone; the hero's photo sits on a
 *   rounded stage, the product cards are framed like a device in a tray.
 *   Container 1280.
 * - Layout (phone first, then a computer):
 *
 *     ┌──────── titanium violet band ───────┐   1 hero: split, words at the start, the phone
 *     │ Smartphones, tablets  ┌──────────┐  │     standing on a lilac stage at the end
 *     │ and smartwatches      │  phone   │  │     (on a phone: the words, then the stage)
 *     │ [Shop] (New in)       │  stage   │  │
 *     ├─────────────────────────────────────┤
 *     │ Smartphones ──────────────── [▢]    │   2 the categories as huge names in ruled rows,
 *     │ Tablets ─────────────────────       │     the first one's photo beside the list
 *     │ [▣][▣][▣][▣]                        │   3 the four newest: framed cards, 3:4 on white
 *     │ ┌ Screen │ ▣ A │ ▣ B │ ▣ C ┐        │   4 THE SPEC SHEET (signature): the store's phones
 *     │ │ Storage│ 128 │ 256 │ 512 │        │     side by side, the seller's rows, row names
 *     │ └ Battery│ ... │ ... │ ... ┘        │     pinned while a phone swipes the columns
 *     │ ███ violet half │ phone + cable ███ │   5 story `two-tone` on the brand colour (photo break)
 *     │ accessories row (library, 3)        │   6 one category in a row
 *     │ ═════ watch and tablet, wide ═════  │   7 banner `wide` (photo break)
 *     │ more new arrivals (library grid, 4) │   8 the next four newest
 *     │ NEW DEVICES (huge heading) [email]  │   9 newsletter `big` on the brand colour; bar + line chrome
 *     └─────────────────────────────────────┘
 *   Everything reads from the start: a phone shop is a catalogue to scan,
 *   not a vitrine, so no heading is centred.
 * - The one signature moment: the spec sheet (`sections/spec-sheet.ts`).
 *   Everything else stays quiet: no eyebrows over headings, no numbered
 *   markers (the categories are not a sequence), no middle-dot strings.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The first palette was the electric blue of a tech store on white; five
 *   electronics and mobile siblings already sit at 215–230° on white. It is now
 *   a deep violet (hue 261°) on a lilac-grey tray, the colour of a phone's
 *   finish rather than a "tech" colour.
 * - The sheet began as a grid of cards with spec chips under each phone,
 *   the SaaS-card kit; it is now a real table with ruled rows and a pinned
 *   row-name column, which is what a spec sheet is and what a phone screen
 *   can scroll.
 * - The products began square on white like every sibling; phones are tall,
 *   so they stand at 3:4 in a framed card, filling the frame.
 * - The hero began full-bleed on a dark photo, TechHub's and Arena's look;
 *   the violet band with the phone on its own stage is calmer and lets the
 *   device be the picture.
 *
 * Why it is none of the electronics and mobile-accessories themes (spec
 * §3.1, checked in ishara.test.ts): the bar header with the line footer (no
 * sibling pairs them); the split hero on the brand colour with the photo on
 * a stage; framed cards on a 3:4 photo; Almarai over Noto Sans Arabic (no
 * sibling sets either face); a violet primary at least 30° from every
 * sibling's blues, crimson, teal and near-blacks, on its own page colour;
 * and a home with the spec sheet, which only this theme has. The coming W4
 * themes for chargers and phone cases are left the bold, colourful and
 * playful looks.
 *
 * Motion: `motionLevel: "refined"` (index.ts). The hero is on screen at first
 * paint and stays still; headings blur in, the photo sections and the sheet
 * unmask once, the banner photo drifts. Refined, not cinematic: phone shoppers
 * scan and compare, so the page stays crisp and fast, with polish in the
 * reveals and nothing that holds the reader. Reduced motion is honoured by
 * the platform. No React here.
 */
import { L } from "../../../designs/_kit";
import type { ThemeSpec } from "../../kit/theme";

export const ISHARA_KEY = "ishara";
export const RADIUS = 16;
/** The one paper every packshot is shot on (`.editions-inbox/16-alternates/mobiles-ishara/PROMPTS.md`). */
export const STAGE_PAPER = "#ffffff";

export const THEME = {
  palette: ["#f3f2f6", "#e6e3ee", "#40266f", "#1a1525", "#a995e0"],
  colors: {
    primary: "#40266f",
    secondary: "#e6e3ee",
    background: "#f3f2f6",
    foreground: "#1a1525",
    muted: "#585169",
    border: "#d6d2e0",
    accent: "#a995e0",
  },
  fonts: { heading: "Almarai", body: "Noto Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  // Phones standing upright at 3:4 on white, shown whole.
  productStage: { ratio: "3:4", fit: "contain", background: STAGE_PAPER },
  motion: { reveal: true, hoverZoom: true },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, the buy box on a
  // card, the reviews on the lilac band.
  productPage: {
    thumbs: "side",
    surface: "card",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  // The library grids' card: an outlined card, like the framed main grid.
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
