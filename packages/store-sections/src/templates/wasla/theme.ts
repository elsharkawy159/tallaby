/**
 * Wasla's tokens (`wasla`, the earbuds niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a tidy accessories counter, square-cut and calm. The first screen
 * is a slideshow of three panels, the words on a light fade beside each
 * product photo; then the kinds as grey circles with their counts, the newest
 * pieces on plain cards with the categories as pills over them, three plain
 * columns of what each product page says, the first category as a swipe row,
 * a mosaic of four still lifes, and a dark brand footer. The one memorable
 * thing is the panel slideshow.
 *
 * Why it is not its neighbours in mobile accessories: Volt (`volt`) opens on
 * a bento with a product tile; Kabl (`kabl`) on a search banner with tag
 * tiles. Wasla takes the minimal header with the brand footer, the panel
 * slideshow, circle tiles with counts and plain cards.
 *
 * Design system (the tree look's, kept): white paper, ink `#242424`, a calm
 * blue `#2e6bc6` for buttons (white on it 5.2:1), a light-grey `#f3f3f3`
 * shelf, muted `#6b6b6b` (5.3:1 on white, 4.8:1 on the shelf), a pale blue
 * `#e8f0fb` for marks only. Alexandria throughout, square corners and a
 * 1320px container. Motion: the slideshow's own turn and the kit's reveals.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const WASLA_KEY = "wasla";
export const RADIUS = 0;

export const THEME = {
  palette: ["#ffffff", "#f3f3f3", "#2e6bc6", "#242424"],
  colors: {
    primary: "#2e6bc6",
    secondary: "#f3f3f3",
    background: "#ffffff",
    foreground: "#242424",
    muted: "#6b6b6b",
    border: "#e6e6e6",
    accent: "#e8f0fb",
  },
  fonts: { heading: "Alexandria", body: "Alexandria" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs under the photo.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "paper",
    copy: { reviews: L("آراء عملائنا", "Customer reviews"), related: L("منتجات تناسبه", "Goes well with") },
  },
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "motion" | "productPage" | "card">;
