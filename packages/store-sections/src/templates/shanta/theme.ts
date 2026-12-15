/**
 * Shanta's tokens (`shanta`, the handbags niche, a Liquid theme on the kit).
 *
 * Concept: a handbag counter in a quiet boutique. The first screen is the
 * word itself, set big in a curved display face, with the bag on its plinth
 * in a small frame off to one side (the editorial hero, `below`); then the
 * bags by type on portrait tiles with their counts, the best sellers on
 * centred cards, the leather up close, one bag explained point by point beside
 * its photo, and a letter for new styles. The one memorable thing is the
 * oversized heading next to the framed bag.
 *
 * Why it is not its neighbours in shoes & bags: Kasr opens on a shoe-box
 * ticket with side campaigns and lists its categories in rows; Ghorza is a
 * dark product stage with a price tag; Tasfya a printed pool poster; Nabd a
 * bento of tiles; Safar a full-bleed photo with a search box. Shanta takes the
 * editorial hero, the bar header and the columns footer, centred cards and
 * 4px corners.
 *
 * Design system (chosen with the frontend-design skill; the tree look's
 * palette and type, kept): white paper `#ffffff`, a pale mineral grey
 * `#e4e7e1` for bands, a bottle green `#1f3a2e` for buttons (white on it
 * 12:1), ink `#18201b`, muted `#59635c` (6:1 on white, 5:1 on the mineral),
 * camel `#b8875a` for marks only (the colour of the bags). El Messiri
 * headings (the curve of a handle) over Almarai. 4px corners, tailored like
 * a structured bag. The handbags pack's square packshots sit whole on a
 * white 1:1 stage. Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const SHANTA_KEY = "shanta";
export const RADIUS = 4;

export const THEME = {
  palette: ["#ffffff", "#e4e7e1", "#b8875a", "#1f3a2e"],
  colors: {
    primary: "#1f3a2e",
    secondary: "#e4e7e1",
    background: "#ffffff",
    foreground: "#18201b",
    muted: "#59635c",
    border: "#d4d9d2",
    accent: "#b8875a",
  },
  fonts: { heading: "El Messiri", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): the photo at the end, thumbs beside it, reviews on the shelf.
  productPage: {
    gallery: "end",
    thumbs: "side",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("تتناسق معها", "Goes well with") },
  },
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
