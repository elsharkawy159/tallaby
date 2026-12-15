/**
 * Nabd's tokens (`sports-bold`, the sneakers niche, a Liquid theme on the kit).
 *
 * Concept: a street sneaker shop that sells by the pair. The first screen is
 * a bento of tiles: the message on a concrete tile, the pair large in its
 * own tile, the newest featured pair with its price, and the size range on an
 * infrared tile (the mosaic hero, `bento`); then the styles in rings, the
 * newest pairs on square cards with the styles as quick links, the shop wall
 * with its card over the photo's corner, a photo wall of the range (the
 * trade's own section: sneakers are bought on looks), and a sign-up that
 * says what the letters cover. The one memorable thing is the infrared size
 * tile.
 *
 * Why it is not its neighbours in shoes & bags: Shanta opens on a big
 * editorial heading, Kasr on a shoe-box ticket, Ghorza on a dark product
 * stage, Tasfya on a pool poster, Safar on a full-bleed photo with a search
 * box. Nabd takes the bento hero, the ring categories, the bar header with
 * the one-line footer, square plain cards with quick links and 10px corners.
 *
 * Design system (the tree look's palette and type, kept): white paper, a
 * cool concrete grey `#eceeec` for bands, an infrared red `#c4331b` for
 * buttons and the size tile (white on it 5.5:1, 4.7:1 on the concrete; a shade deeper than the tree look's #d0381f, which read 4.2:1 on the concrete), deep navy ink `#131a32`,
 * muted `#586074` (6.3:1 on white, 5.4:1 on concrete), a pale periwinkle
 * `#b6c4ff` for marks only. Alexandria headings (wide and geometric, like
 * the lettering on a shoebox) over Noto Sans Arabic. 10px corners. The
 * pack's square packshots sit whole on a white 1:1 stage. Motion: the kit's
 * own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import { SNEAKERS } from "../editions/packs/shoes-bags/sneakers";
import type { ThemeSpec } from "../kit/theme";

export const SPORTS_BOLD_KEY = "sports-bold";
export const RADIUS = 10;

export const THEME = {
  palette: ["#ffffff", "#eceeec", "#c4331b", "#131a32"],
  colors: {
    primary: "#c4331b",
    secondary: "#eceeec",
    background: "#ffffff",
    foreground: "#131a32",
    muted: "#586074",
    border: "#d9dce2",
    accent: "#b6c4ff",
  },
  fonts: { heading: "Alexandria", body: "Noto Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo on a shelf panel.
  productPage: {
    thumbs: "bottom",
    surface: "shelf",
    band: "paper",
    copy: SNEAKERS.productPage?.copy ?? { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "compact",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
