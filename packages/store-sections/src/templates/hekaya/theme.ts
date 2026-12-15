/**
 * Hekaya's tokens (`hekaya`, the books niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a picture-book shop. The first screen is split: the words on the
 * navy brand panel with a badge above the heading, the wooden animals on a
 * stack of books at the start; then the shelves as portrait cards, the most
 * ordered books on framed cards, what every book's page lists in a bento with
 * a navy tile, the learning row, a wide photo of full shelves under its
 * heading, the next best sellers and a big sign-up on the cream shelf. The one
 * memorable thing is the navy cover-like hero.
 *
 * Why it is not its neighbours in books: Doodle (`doodle`) opens on a bento of
 * tiles, Toot (`kids-luxe`) on a video. Hekaya keeps the centred header and
 * the columns footer.
 *
 * Design system (the tree template's, kept): white paper, a cream shelf
 * `#fde8c9`, navy `#1f3a5f` for ink and buttons (white on it 11.5:1), a sunny
 * yellow `#ffc94d` for marks only, never text. Baloo Bhaijaan 2 throughout,
 * round 22px corners. Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const HEKAYA_KEY = "hekaya";
export const RADIUS = 22;

export const THEME = {
  palette: ["#fffaf1", "#fde8c9", "#ffc94d", "#1f3a5f"],
  colors: {
    primary: "#1f3a5f",
    secondary: "#fde8c9",
    background: "#ffffff",
    foreground: "#1f3a5f",
    muted: "#566781",
    border: "#f0dfc1",
    accent: "#ffc94d",
  },
  fonts: { heading: "Baloo Bhaijaan 2", body: "Baloo Bhaijaan 2" },
  radius: RADIUS,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): the shelf surface, thumbs at the side, reviews on the shelf.
  productPage: { surface: "shelf", thumbs: "side", band: "shelf", copy: { reviews: L("آراء القرّاء", "What readers say"), related: L("كتب قد تعجبك", "Books to read next") } },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "productStage" | "motion" | "productPage" | "card">;
