/**
 * Atara's tokens (`atara`, the spices and herbs niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: the attar's shelves. The first screen is a paprika panel split
 * with one photo of ground spices, a small badge over the heading; then the
 * shelves as a ruled index with the first shelf's photo, the most ordered
 * centred on a soft parchment band, the story in a round frame like the lid
 * of a jar, one shelf's row, the kinds of the trade in plain ruled columns,
 * the next best sellers and the promises. The one memorable thing is the
 * ruled shelf index: an attar is shelves of labelled jars.
 *
 * Why it is not its neighbours in food: Lahma (`lahma`) is a red poster;
 * Sizzle (`sizzle`) big inline type with photos in the line; Khodar
 * (`khodar`) a search box. Atara is the centred header with the columns
 * footer, the only split hero of the industry, the ruled category index and
 * centred cards.
 *
 * Design system (the tree look's, kept): white paper, burnt paprika
 * `#a63d10` for buttons and the hero panel (white on it 6.4:1), ink
 * `#2a1a0e`, a parchment `#f3e6cf` shelf (paprika on it 5.2:1), muted
 * `#6c5642`, saffron `#e9b949` for marks only, never text. El Messiri
 * headings over Almarai, 10px corners. Products whole on a square white
 * stage. Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const ATARA_KEY = "atara";
export const RADIUS = 10;

export const THEME = {
  palette: ["#fbf7ef", "#f3e6cf", "#e9b949", "#a63d10"],
  colors: {
    primary: "#a63d10",
    secondary: "#f3e6cf",
    background: "#ffffff",
    foreground: "#2a1a0e",
    muted: "#6c5642",
    border: "#e6d4b2",
    accent: "#e9b949",
  },
  fonts: { heading: "El Messiri", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the shelf.
  productPage: { thumbs: "bottom", band: "shelf", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") } },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
