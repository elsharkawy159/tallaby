/**
 * Kasr's tokens (`kasr`, the women's shoes niche, a Liquid theme on the kit).
 *
 * Concept: a women's shoe shop set like a quiet gallery, each pair on its own
 * plinth. The first screen is a shoe-box ticket: a big photo with a numbered
 * paper label on its corner (the size range, the headline, one button) and
 * two side campaigns beside it (the mosaic hero, `ticket`); then the
 * categories as a ruled list led by one big photo, the best sellers on a
 * porcelain band, the size chart in centimetres (the trade's own section), the
 * fit story on one wide photo, and a big sign-up band. The one memorable thing
 * is the ticket on the corner of the photo.
 *
 * Why it is not its neighbours in shoes & bags: Shanta opens on a big
 * editorial heading, Ghorza on a dark product stage with a price tag, Tasfya
 * on a pool poster, Nabd on a bento of tiles, Safar on a full-bleed photo
 * with a search box. Kasr takes the ticket hero, the category list, the
 * centred header with the one-line footer, plain cards on a tinted band and
 * square corners.
 *
 * Design system (the tree look's palette and type, kept): white paper, a
 * cool porcelain `#eef0f4` for bands, a bordeaux patent `#6e1834` for
 * buttons (white on it 11:1), ink `#241619`, muted `#665b60` (6:1 on white,
 * 5.4:1 on porcelain), a powder blue `#c9d6e6` for marks only. Amiri
 * headings (a high-contrast naskh, like the lettering on a shoe-box lid)
 * over Tajawal (plain, for sizes in centimetres). Square corners. The pack's
 * square packshots sit whole on a white 1:1 stage. Motion: the kit's own
 * reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const KASR_KEY = "kasr";
export const RADIUS = 0;

export const THEME = {
  palette: ["#ffffff", "#eef0f4", "#c9d6e6", "#6e1834"],
  colors: {
    primary: "#6e1834",
    secondary: "#eef0f4",
    background: "#ffffff",
    foreground: "#241619",
    muted: "#665b60",
    border: "#dcdee5",
    accent: "#c9d6e6",
  },
  fonts: { heading: "Amiri", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on the paper.
  productPage: {
    thumbs: "side",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "What our customers say"), related: L("أحذية قد تعجبك", "Shoes you may like") },
  },
  card: "classic",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
