/**
 * Sibgha's tokens (`sibgha`, an alternate template of the t-shirts niche: plain
 * oversized T-shirts, hoodies, sweatshirts and sweatpants; a Liquid theme on
 * the kit; spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md`, W1).
 *
 * Concept: the dye house. A basics shop sells the same few cuts in many
 * colours, so colour is the merchandise. The page is heather grey cotton, the
 * one brand colour is a dye violet, everything else stays quiet so the
 * garments' own colourways do the talking. The shopper arrives from TikTok or
 * Instagram on a phone: the first screen is a wide cinema frame of a concrete
 * studio and a rail of hoodies that slowly pushes in as you scroll; then the
 * categories; then the signature.
 *
 * The one memorable thing (the signature, two bespoke sections in
 * `sections/`):
 * - **The drop** (`drop.ts`, placed as `products`): the newest pieces as a
 *   sideways row of oversized flat-lays on a dye-violet band, under a heading
 *   set as large as the clothes are cut, ending in an "everything new" tile.
 * - **The colour wall** (`colours.ts`): a wall of folded tees by colour, and a
 *   row of dye swatches under it, each one searching the shop for its colour.
 * Everything around them is calm (the frontend-design rule: spend boldness in
 * one place).
 *
 * Why it is none of its siblings (spec §3.1, checked in `sibgha.test.ts`):
 * - Streetwear (the niche's primary) is a black poster with an acid-lime
 *   sticker, Rubik, square corners, a bar header and a one-line footer, a
 *   bento of categories and framed cards. Sibgha is light and colour-led:
 *   heather page, violet brand, Kufam over Vazirmatn, soft 10px corners, the
 *   minimal header with its own label footer (`sections/footer.ts`), the full
 *   hero as a wide banner, tall category tiles with the heading in a column at
 *   the start, and its own drop card.
 * - No fashion theme uses Kufam, a violet primary or a grey page: the fashion
 *   primaries are navies and blues (Zay, Bold, Sports, Mawja, Noura), wines
 *   and rust (Hareer, Sitara, Warm, Jouri), black (Vella, Streetwear) and
 *   greens (Dafa, Mihna); their pages are white or near white.
 *
 * Design plan (frontend-design skill), reviewed against the generic defaults:
 * - Colour. Heather page `#e4e3df` (cotton heather, not cream and not white);
 *   ink `#1d1a26` (a dyed black with violet in it); dye violet `#6a2fc0` for
 *   buttons, links, prices and the drop band (white on it 7.6:1, violet on the
 *   page 5.9:1); fresh cotton `#f6f5f2` as the shelf; muted `#4f4c5a` (6.5:1
 *   on the page); a heather line `#cbc9c2`; burnt orange `#e2622b` as the
 *   accent, which no kit section draws: it lives in the photos only.
 *   First draft was ink + a neon accent on a dark page, the streetwear
 *   default (and the generic "near-black + acid" tell): dropped for a light
 *   page where the brand is one saturated dye, as a dye card would show it.
 * - Type. Kufam headings: a blocky geometric kufi, set big and heavy, like
 *   screen-print block letters on a shop wall; Vazirmatn for names, prices and
 *   text, plain and very readable on a phone. No letter-spacing or uppercase.
 * - Layout (phone first):
 *
 *     [ minimal header: name ........ search  cart  menu ]
 *     [ HERO  full-bleed wide banner: the rail of hoodies, words at the
 *             bottom start on the scrim; pushes in on scroll            ]
 *     [ CATEGORIES  heading column | 4 tall folded-stack tiles        ]
 *     [ THE DROP  violet band, huge heading,
 *       → [flat-lay][flat-lay][flat-lay][flat-lay][everything new]    ]
 *     [ COLOUR WALL  wide photo of cubbies by colour
 *                    [■][■][■][■][■][■][■][■] swatches that search    ]
 *     [ one category's row (library)                                  ]
 *     [ STORY  two-tone: violet half | the folded grey hoodie         ]
 *     [ best sellers grid (library)                                   ]
 *     [ newsletter, big and ruled ]   [ label footer ]
 *
 *   Words align to the start everywhere (no centred blocks but the
 *   newsletter); nothing is numbered (nothing here is a sequence).
 * - Shape. 10px corners: soft like a folded hem, not pills, not square.
 * - Product stage. 1:1 contain on white: the packshots are square white flat
 *   lays, so every piece shows whole in one white square, which reads as a
 *   card on the heather page and on the violet band.
 * - Motion. Level `cinematic` (F-148a): one bold moment, the hero pushing in
 *   (zoom) as the page scrolls; the drop's heading rises word by word; the
 *   colour wall unmasks and drifts; the rest blurs in. The header, footer and
 *   forms never move, and reduced motion turns it all off.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const SIBGHA_KEY = "sibgha";
export const RADIUS = 10;

export const THEME = {
  palette: ["#e4e3df", "#f6f5f2", "#e2622b", "#6a2fc0"],
  colors: {
    primary: "#6a2fc0",
    secondary: "#f6f5f2",
    background: "#e4e3df",
    foreground: "#1d1a26",
    muted: "#4f4c5a",
    border: "#cbc9c2",
    accent: "#e2622b",
  },
  fonts: { heading: "Kufam", body: "Vazirmatn" },
  radius: RADIUS,
  containerMaxWidth: 1360,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, the buy box on the
  // cotton surface, the reviews on the violet band.
  productPage: {
    thumbs: "side",
    surface: "card",
    band: "brand",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع بألوان أخرى", "More colours and cuts") },
  },
  // The library grids' card: a round cart icon beside the price (an everyday shop), unlike its neighbours by
  // sortOrder (Streetwear framed, Zay quiet).
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
