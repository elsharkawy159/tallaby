/**
 * Tawla's tokens (`tawla`, the crochet and embroidery niche's template, a
 * table linen shop, a Liquid theme on the kit, F-146h).
 *
 * Concept: a linen cupboard. The first screen is big words with the green
 * runner photo beside the whole text column; then the categories as wide
 * photos with their names on a dark fade, the newest linen on centred cards,
 * what every piece's page lists beside its heading, the napkins row, the
 * folded linen with the range's words on a card over its corner, more new
 * pieces and a sign-up beside the words on the oatmeal shelf. The one
 * memorable thing is the heading set as large as the photo.
 *
 * Why it is not its neighbours in handmade: Sabat (`gifts-warm`) opens split
 * on a kraft shelf, Fokhar (`fokhar`) on a bento of tiles, Wahag
 * (`gifts-luxe`) on a candle video. Tawla keeps the bar header with the
 * categories menu and the brand footer.
 *
 * Design system (the tree template's, kept): white paper, an oatmeal shelf
 * `#ebe7dc`, near-black ink `#202523`, indigo `#355c7d` for buttons (white on
 * it 7.1:1), a straw `#f2c57c` for marks only, never text. El Messiri
 * headings over Noto Sans Arabic, crisp 8px corners. Motion: the kit's own
 * reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const TAWLA_KEY = "tawla";
export const RADIUS = 8;

export const THEME = {
  palette: ["#f8f6f1", "#ebe7dc", "#f2c57c", "#355c7d"],
  colors: {
    primary: "#355c7d",
    secondary: "#ebe7dc",
    background: "#ffffff",
    foreground: "#202523",
    muted: "#5c625e",
    border: "#dcd6c7",
    accent: "#f2c57c",
  },
  fonts: { heading: "El Messiri", body: "Noto Sans Arabic" },
  radius: RADIUS,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): the gallery at the end, an outline button, reviews on the paper.
  productPage: { gallery: "end", thumbs: "bottom", button: "outline", band: "paper", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("أكمل طاولتك", "Dress the whole table") } },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "productStage" | "motion" | "productPage" | "card">;
