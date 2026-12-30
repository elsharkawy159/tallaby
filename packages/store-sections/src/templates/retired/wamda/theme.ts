/**
 * Wamda's tokens (`wamda`, an alternate template of the `chargers-cables`
 * niche, a Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.2 and §3).
 *
 * Concept: the copper inside the cable. Four of our stores sell chargers and
 * cables: wall and car chargers, USB-C, Lightning and Micro-USB cables, power
 * banks, wireless pads, adapters and hubs. Their shoppers rarely know a
 * product's name; they know the hole in their phone. So the theme starts
 * from the port: after the kinds, a board of big drawn connector faces asks
 * "which one is yours?" and sends each to its category. The niche's primary,
 * Kabl (`kabl`), is electric blue on white and opens on a search banner;
 * Wamda is copper wire on cool PVC grey and opens on type.
 * The name is «ومضة», a flash or spark: the small light of a plug meeting its
 * port. No copy or label of the theme may hold it (the Liquid checks forbid
 * the theme's name in section code).
 *
 * Design plan (frontend-design pass 1):
 * - Colour, from a cut cable: copper `#9a3f12` (primary: buttons, links,
 *   prices, the two-tone banner; white on it 6.8:1, on the page 6:1), cable
 *   graphite `#20262b` (ink, and the connector board and footer bands), PVC
 *   grey `#eff1f0` (page: cool, never cream), insulation grey `#dfe3e2`
 *   (shelf), slate `#4f5a5f` (muted, 6.3:1 on the page, 5.4:1 on the shelf)
 *   and a charge-lamp amber `#e8a33d` as the accent: the connector lines on
 *   the graphite board and small marks only, never text on the page.
 * - Type: Readex Pro for headings, set bold: geometric and squared like the
 *   moulding on a plug or the print on a spec label; Almarai for body,
 *   prices and labels, plain and open. No letter-spacing or uppercase.
 * - Shape: 6px corners (a moulded plug's edge, not a pill). Container 1320.
 *   Packshots whole on a white 3:4 stage: a coiled cable and a brick charger
 *   both stand upright with air around them.
 * - Layout (phone first, then a computer):
 *
 *     Chargers (( cable end )) cables (( plug )) and power banks      1 hero: editorial `inline`, the heading is the
 *     line · [Shop now]                                                  picture, two capsule photos of cable ends in it
 *     [ big tile: wall chargers ]  ─ car chargers ─ cables ─ …         2 the kinds: a lead tile beside ruled rows
 *     ███ graphite board ███████████████████████████████████████      3 THE CONNECTOR BOARD (signature): five port
 *       ⊂═⊃     ▭     ⏢     ▭▭     ((·))                                 faces drawn in amber, each on its cable down
 *        │       │     │      │       ┆                                  to its name, linking to its category;
 *      USB-C Lightning Micro USB-A Wireless                              then "for which device?" chips
 *     new in: ▯ ▯ ▯ ▯ grey shelf cards, 3:4 white stage, copper pill   4 the newest four
 *     [copper half | photo half]                                       5 banner, two-tone (photo-led break)
 *     power banks row (library, 3 across)                              6 one category in a row
 *     photo + words, on the insulation grey                            7 story (photo-led break)
 *     more new in (library grid, 4)                                    8 the next four newest
 *     sign-up: split, on a rounded grey card                           9 newsletter, then the socket footer
 *   Text is start-aligned everywhere; only the board's names sit under their icons.
 * - The one signature moment: the connector board (`sections/connectors.ts`):
 *   the port faces are drawn in inline SVG from a select per tile (generic
 *   shapes, no brand marks), each joined by a short cable line to its name;
 *   a tile links to the first of the store's categories whose name holds its
 *   label ("USB-C" finds "USB-C cables"), else to a search for it. Under it,
 *   device chips (phone, tablet, laptop, car) link the same way.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - Blue on white is what every electronics theme of ours is (five of nine);
 *   copper on PVC grey is the cable itself, and no sibling has a warm primary.
 * - The board began on the page colour as plain icon chips (a SaaS feature
 *   row); on the graphite band, drawn large in the charge-lamp amber with a
 *   cable under each, it is the store's identity.
 * - The hero began as a full photo banner (Kabl, TechHub, Arena have it);
 *   type with two capsule photos inside the line reads like the cable itself.
 * - No eyebrows over every heading, no middle-dot meta strings, no arrows on
 *   buttons, no numbers on things that are not a sequence.
 *
 * Why it is none of the electronics and mobile-accessories themes (spec
 * §3.1, checked in wamda.test.ts): its own socket footer (`ft--port`, no
 * theme has it); the editorial `inline` hero (none of them has an editorial
 * hero); shelf cards on a 3:4 portrait frame; Readex Pro over Almarai (no
 * sibling sets Readex Pro as its heading; Ishara, the mobiles alternate of
 * this wave, sets Almarai over Noto Sans Arabic and framed portrait cards); a copper primary (hue 22°) on a grey-green page
 * (the others are blue, crimson, teal or near-black on white or blue-grey);
 * and its own home order with the connector board.
 *
 * Motion: `motionLevel: "refined"` (index.ts). The hero is on screen at first
 * paint; the photo sections unmask, headings and lines blur in, the board's
 * heading rises word by word and its tiles reveal in turn, the banner drifts.
 * Reduced motion is honoured by the platform. No React here.
 */
import { L } from "../../../designs/_kit";
import type { ThemeSpec } from "../../kit/theme";

export const WAMDA_KEY = "wamda";
export const RADIUS = 6;
/** The paper every packshot is shot on and the stage it sits on. */
export const STAGE_PAPER = "#ffffff";

export const THEME = {
  palette: ["#eff1f0", "#dfe3e2", "#9a3f12", "#20262b", "#e8a33d"],
  colors: {
    primary: "#9a3f12",
    secondary: "#dfe3e2",
    background: "#eff1f0",
    foreground: "#20262b",
    muted: "#4f5a5f",
    border: "#c9cfcd",
    accent: "#e8a33d",
  },
  fonts: { heading: "Readex Pro", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  // Coils, bricks and pads whole on white: contain on an upright 3:4 frame with air around them.
  productStage: { ratio: "3:4", fit: "contain", background: STAGE_PAPER, padding: 14 },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, the buy box flat,
  // the reviews on the insulation grey.
  productPage: {
    thumbs: "side",
    surface: "flat",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("منتجات قد تناسب جهازك", "Products that may suit your device") },
  },
  // The library grids' card: the hairline card, like the kit grid's.
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
