/**
 * Saa's tokens (`saa`, the wearables niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a watch counter laid out like a phone's home screen. The first
 * screen is a bento of rounded tiles: the words, a tall desk photo, the
 * store's featured watch with its price and a rose note tile; the categories
 * follow as photo tiles with their names on paper tags, the most ordered on
 * soft shelf cards, why the shop is easy to buy from on a rose band, the
 * ways the store's checkout takes payment, and one wide photo of a watch on
 * a laptop. The one memorable thing is the rounded bento, like app tiles.
 *
 * Why it is not its electronics neighbours: TechHub (`techhub`) opens on a
 * search panel, Arena (`arena`) on a dark full-bleed screen, Zaki (`zaki`) on
 * a split panel, Electronics Luxe on a video and Shasha (`shasha`) on a
 * slideshow. Saa is the only bento hero, the only bar header with the brand
 * footer and the only shelf cards with 20px corners.
 *
 * Design system (the tree look's, kept): white paper, a warm `#ebebe6`
 * shelf, near-black ink `#18181b`, a rose red `#be123c` for buttons and
 * bands (white on it 6.3:1, 5.3:1 on the shelf; deepened from the tree look's `#e11d48`, 3.9:1 on the shelf), muted `#55555c` (7.5:1 on white, 6.1:1 on the
 * shelf) and a lemon `#fde047` for marks only, never text. Tajawal
 * throughout, 20px corners. Watches sit whole on a square white stage.
 * Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const SAA_KEY = "saa";
export const RADIUS = 20;

export const THEME = {
  palette: ["#f7f7f5", "#ebebe6", "#fde047", "#be123c"],
  colors: {
    primary: "#be123c",
    secondary: "#ebebe6",
    background: "#ffffff",
    foreground: "#18181b",
    muted: "#55555c",
    border: "#dcdcd5",
    accent: "#fde047",
  },
  fonts: { heading: "Tajawal", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): the buy column on the shelf, thumbs under the photo.
  productPage: { surface: "shelf", thumbs: "bottom", band: "paper", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("سيور وإكسسوارات", "Straps and extras") } },
  card: "compact",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
