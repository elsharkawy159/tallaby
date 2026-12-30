/**
 * Mirah's tokens (`mirah`, an alternate template of the `makeup` niche, a
 * Liquid theme on the kit; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §2, §3 and wave W5).
 *
 * Concept: the backstage vanity table. Four of our stores saved the makeup
 * niche and five beauty stores sell makeup: lipsticks and glosses, blush,
 * eye palettes, nail polish, foundation and concealer, mascara and liners,
 * brushes and sponges. A makeup shopper buys a colour before a product: which
 * red, which pink, which brown. The theme answers with colour first: a wall
 * of shade chips, each family one tap from its category. The niche's primary,
 * Beauty Bold (`beauty-bold`), is magenta on white with a collage; Mirah is
 * the opposite: an ultraviolet backstage, lilac mirror paper, products
 * standing on pale acrylic. The name is «مرآة», the vanity mirror: a word of
 * no section code and of none of the copy.
 *
 * Design plan (frontend-design pass 1):
 * - Colour, six tokens from a backstage table under cool light: ultraviolet
 *   `#392b88` (primary: the hero band, buttons, links, prices, the footer;
 *   white on it 11.2:1, it on the page 10.4:1), aubergine ink `#1c1733`,
 *   mirror lilac `#f7f5fb` (page: a cool, faintly violet white, never cream),
 *   powder lilac `#ebe7f4` (shelf), dusk `#58526d` (muted, 6.8:1 on the page,
 *   6.1:1 on the shelf) and lipstick `#e0435f` (accent: marks only, never
 *   text). Packshots stand on one pale lilac acrylic sheet, shown on a 3:4
 *   cover frame (`STAGE_PAPER` behind them while they load).
 * - Type: Readex Pro for headings, set heavy and tight like the print on a
 *   compact's lid; Almarai for body, prices and shade names, open and plain.
 *   No letter-spacing or uppercase.
 * - Shape: 20px corners, soft like a compact; container 1320.
 * - Layout (phone first, then a computer):
 *
 *     ┌██ ULTRAVIOLET PANEL ████████████████████████████┐   1 hero: split, the photo on a lilac stage with a
 *     │ heading, line, button        ┌──stage──────┐ ○  │     lavender compact circle at its corner
 *     │                              │  acrylic     │    │
 *     └──────────────────────────────┴──────────────┴────┘
 *     │ heading column │ ▯ ▯ ▯ ▯ / ▯ ▯ ▯ ▯  tall tiles     2 categories: 4 + 4 tall tiles beside a heading
 *     │ new in: ▯ ▯ ▯ ▯ centred cards on 3:4 acrylic        3 the newest four
 *     │ ███ THE SHADE WALL on the dark band ██████████      4 SHADE WALL (signature): four families of four
 *     │  Lipstick   Blush    Eyes     Nails                   chips (seller-typed name + colour), each family
 *     │  ▬ nude     ▬ peach  ▬ gold   ▬ beige                 headed by a link to its category
 *     │ ( round mirror photo )  the vanity, in words         5 story in a ring: the round mirror (photo break)
 *     │ one category in a row (library, 3 across)           6 the store's 4th category
 *     │ brushes in a cup, wide, words beside                 7 banner (photo break)
 *     │ more new in (library grid, 4)                        8 the next four newest
 *     │ a paper card over a swatch-smear photo               9 newsletter, then the compact footer
 *     └──────────────────────────────────────────────────
 *   Text is start-aligned except the product cards (centred, like a counter).
 * - The one signature moment: the shade wall (`sections/shade-wall.ts`), four
 *   families of four colour chips on the dark band, each chip a smear of the
 *   colour the seller types (a `color` setting) with its name beside it, each
 *   family headed by its category (the Nth of a `collection_list`), so the
 *   wall is kept on apply and links to the store's own categories.
 *
 * Review against the generic defaults (pass 2), and what changed:
 * - The first page was white with a hot pink primary, like every makeup shop
 *   and like Beauty Bold; ultraviolet on a lilac mirror white is the
 *   backstage under its cool lamps, and leaves the colour to the shades.
 * - The shade wall began as round dots under each category tile; as chips on
 *   a dark band it is the tester wall of a makeup counter, the store's identity.
 * - The hero began as a full-bleed photo (Beauty Luxe has it); a stage on the
 *   brand panel with the compact circle is the product standing on acrylic.
 * - No eyebrows over every heading, no middle-dot meta strings, no arrows on
 *   buttons, no numbers (nothing here is a sequence).
 *
 * Why it is none of the beauty and health themes (spec §3.1, checked in
 * mirah.test.ts): the centred header with its own compact footer (every kit
 * pair is taken, and no theme has this footer); a split hero on a stage
 * (Pure and Barber fill their half, Sage has the arch); centred cards on a
 * portrait frame; Readex Pro over Almarai (no beauty or health theme sets
 * Readex Pro as its heading); an ultraviolet primary (hue 249°, at least 30°
 * from every sibling: blue Khusla 219°, plum Ghasool 279°) on a lilac page;
 * and its own home order with the shade wall, which only this theme has.
 *
 * Motion: `motionLevel: "refined"` (index.ts). The hero is on screen at first
 * paint; photo sections unmask, headings blur in, the shade wall's heading
 * rises word by word and its families come in one after another; the banner
 * drifts. Nothing pins. Reduced motion is honoured by the platform. No React.
 */
import { L } from "../../../designs/_kit";
import type { ThemeSpec } from "../../kit/theme";

export const MIRAH_KEY = "mirah";
export const RADIUS = 20;
/** The acrylic sheet every packshot is shot on, behind each photo while it loads. */
export const STAGE_PAPER = "#f1eef6";

export const THEME = {
  palette: ["#f7f5fb", "#ebe7f4", "#392b88", "#1c1733", "#e0435f"],
  colors: {
    primary: "#392b88",
    secondary: "#ebe7f4",
    background: "#f7f5fb",
    foreground: "#1c1733",
    muted: "#58526d",
    border: "#d9d3e7",
    accent: "#e0435f",
  },
  fonts: { heading: "Readex Pro", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  // One acrylic sheet behind every packshot: a 3:4 cover frame, so no seam shows around a photo.
  productStage: { ratio: "3:4", fit: "cover", background: STAGE_PAPER },
  motion: { reveal: true, hoverZoom: true },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, the buy box flat,
  // the reviews on the powder band.
  productPage: {
    thumbs: "side",
    surface: "flat",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("منتجات أخرى قد تعجبك", "You may also like") },
  },
  // The library grids' card: the quiet card, plain words under the photo (the kit grid's own cards are centred).
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
