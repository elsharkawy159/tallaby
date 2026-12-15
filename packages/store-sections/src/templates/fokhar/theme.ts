/**
 * Fokhar's tokens (`fokhar`, the ceramics niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a potter's shelf. The first screen is a bento of tiles: the words,
 * the painted mugs photo, the shop's featured piece and a terracotta note;
 * then the categories as tall photos with their names on them, the newest
 * pieces on framed cards, how ceramics are made in three steps beside one
 * photo that changes with the step, the mugs row, a wall of printed photos of
 * plates and bowls, more new pieces and a terracotta sign-up strip. The one
 * memorable thing is the clay-to-table steps.
 *
 * Why it is not its neighbours in handmade: Sabat (`gifts-warm`) opens split
 * on a kraft shelf, Wahag (`gifts-luxe`) on a candle video, Tawla (`tawla`) on
 * big words beside a photo. Fokhar keeps the minimal header and the brand
 * footer.
 *
 * Design system (the tree template's, kept): white paper, a clay shelf
 * `#ecdfd0`, dark clay ink `#2b1d14`, a terracotta for buttons, deepened from
 * `#a4502a` to `#9c4b27` so it reads on the clay shelf (4.65:1; white on it
 * 6.1:1), a biscuit `#e8b98a` for marks only, never text. Noto Naskh
 * Arabic headings over Almarai, soft 20px corners. Motion: the kit's own
 * reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const FOKHAR_KEY = "fokhar";
export const RADIUS = 20;

export const THEME = {
  palette: ["#f7f1ea", "#ecdfd0", "#e8b98a", "#9c4b27"],
  colors: {
    primary: "#9c4b27",
    secondary: "#ecdfd0",
    background: "#ffffff",
    foreground: "#2b1d14",
    muted: "#6c5a4c",
    border: "#dfcdb8",
    accent: "#e8b98a",
  },
  fonts: { heading: "Noto Naskh Arabic", body: "Almarai" },
  radius: RADIUS,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): the shelf surface, thumbs under the photo, reviews on the paper.
  productPage: { surface: "shelf", thumbs: "bottom", band: "paper", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قطع أخرى قد تعجبك", "More pieces you may like") } },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "productStage" | "motion" | "productPage" | "card">;
