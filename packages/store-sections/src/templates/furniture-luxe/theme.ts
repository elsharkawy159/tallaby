/**
 * Marmar's tokens (`furniture-luxe`, the furniture niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a quiet furniture showroom. The first screen is one room edge to
 * edge, most of the screen tall, the words at the start over a soft scrim;
 * then the rooms on tall tiles that fade into their names, the most ordered
 * pieces on plain white cards, the showroom story with its photo overlapping
 * the words, the bedroom row, a ruled list of the rooms, one wide banner and
 * a letter to sign up for. The one memorable thing is the room that fills
 * the first screen.
 *
 * Why it is not its neighbours in home: Mafrash opens on a split half on the
 * soft band, Rokn on a captioned collage, Zarea on a bento of tiles, Tanzim on
 * a stage panel with a numbered category index. Marmar is the only full-bleed
 * room, the only fading tall tiles and the only wordmark footer under the bar.
 *
 * Design system (the tree look's palette and type, kept): white paper, an
 * ivory `#ece6db` shelf, espresso `#2b2622` buttons (white on it 14:1), ink
 * `#1d1b18`, muted `#6b625a` (5.9:1 on white, 4.6:1 on the shelf), brass
 * `#b08d57` for marks only. Amiri headings over IBM Plex Sans Arabic. Square
 * corners, a wide 1440px container. The pack's square packshots sit whole on
 * a white 1:1 stage. Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const FURNITURE_LUXE_KEY = "furniture-luxe";
export const RADIUS = 0;

export const THEME = {
  palette: ["#f7f4ee", "#ece6db", "#2b2622", "#b08d57"],
  colors: {
    primary: "#2b2622",
    secondary: "#ece6db",
    background: "#ffffff",
    foreground: "#1d1b18",
    muted: "#6b625a",
    border: "#ddd5c8",
    accent: "#b08d57",
  },
  fonts: { heading: "Amiri", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs under the photo, reviews on the paper.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "editorial",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
