/**
 * Kholkhal's tokens (`kholkhal`, the hair accessories niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a hair-clip counter for a young shop at pocket-money prices. The
 * first screen is a lilac panel with a cherry badge, the words beside the
 * clips in an arched window; the categories are square cards with their name
 * on the photo; the clips stand in soft lilac trays. The section of its own
 * is "shop by hair type": three big sentences, each a ready search ("a big
 * claw clip, for thick hair"), then the scrunchie campaign on its photo.
 *
 * Kept from the tree look (v5): the palette (white, lilac, cherry, butter),
 * Lemonada (round and bouncy, like a scrunchie) over Rubik, and the soft 18px
 * corners.
 *
 * Why it is not its neighbours: Zahra (`zahra`) is a teal collage with a
 * round close-up; Karat (`karat`) a poster with round lenses; Saat (`saat`)
 * a midnight split. Kholkhal is the lilac arch, the shelf trays and the only
 * finder in the industry.
 *
 * - Colour. White paper, a lilac `#efe9fa` shelf, ink `#25183a`, cherry
 *   `#a3173a` for buttons and bands (white on it is 7.6:1), muted `#65597a`
 *   (6.6:1 on white, 5.6:1 on the shelf), butter `#f4d35e` for marks only.
 * - Type. Lemonada for headings; Rubik for text.
 * - Product stage. 1:1 contain on white.
 * - Motion. The kit's own reveals; no hover zoom.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const KHOLKHAL_KEY = "kholkhal";
export const RADIUS = 18;

export const THEME = {
  palette: ["#ffffff", "#efe9fa", "#f4d35e", "#a3173a"],
  colors: {
    primary: "#a3173a",
    secondary: "#efe9fa",
    background: "#ffffff",
    foreground: "#25183a",
    muted: "#65597a",
    border: "#e4dcf1",
    accent: "#f4d35e",
  },
  fonts: { heading: "Lemonada", body: "Rubik" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): the photo at the end, thumbs beside it, reviews on the shelf.
  productPage: {
    thumbs: "side",
    gallery: "end",
    surface: "flat",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "What buyers say"), related: L("تتناسق معها", "Wear it with") },
  },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
