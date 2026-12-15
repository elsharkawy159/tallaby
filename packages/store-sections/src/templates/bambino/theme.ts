/**
 * Bambino's tokens (`bambino`, the baby essentials niche, a Liquid theme on
 * the kit, F-146h).
 *
 * Concept: a calm nursery shelf. The first screen is split: the words with a
 * small badge on the pale blue shelf beside one arched photo of a soft
 * blanket; then the categories as round photos in one row, the most ordered
 * pieces on centred cards, the materials story beside a nursery corner,
 * the first category in a row, what every product page lists as ruled lines
 * with checks, and a sign-up letter. The one memorable thing is the arch.
 *
 * Why it is not its neighbours in kids: Farha (`farha`) opens on a moving
 * slideshow, Hadaya (`hadaya`) on a brand poster of big words, Farfoosh
 * (`kids-bold`) on a collage. Bambino keeps the minimal header and the
 * columns footer, and stays quiet: no band on the brand colour.
 *
 * Design system (the tree look's, kept): white paper, a pale blue shelf
 * `#eef2f6`, one navy `#30425a` for ink and buttons (white on it 10.2:1),
 * muted `#5e6b7c` (4.8:1 on the shelf), a blush `#f6c9b8` for marks only.
 * Baloo Bhaijaan 2 throughout, round 20px corners. Motion: the kit's own
 * reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const BAMBINO_KEY = "bambino";
export const RADIUS = 20;

export const THEME = {
  palette: ["#fbf8f4", "#eef2f6", "#f6c9b8", "#30425a"],
  colors: {
    primary: "#30425a",
    secondary: "#eef2f6",
    background: "#ffffff",
    foreground: "#30425a",
    muted: "#5e6b7c",
    border: "#e1e6ec",
    accent: "#f6c9b8",
  },
  fonts: { heading: "Baloo Bhaijaan 2", body: "Baloo Bhaijaan 2" },
  radius: RADIUS,
  containerMaxWidth: 1200,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): on the shelf, thumbs under the photo.
  productPage: { surface: "shelf", thumbs: "bottom", band: "paper", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("منتجات أخرى للأطفال", "More for little ones") } },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
