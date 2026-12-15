/**
 * Hodn's tokens (`kids-warm`, the pet accessories niche's template, a Liquid
 * theme on the kit, F-146h).
 *
 * Concept: a cosy toy shop on peach paper. The first screen is a teddy bear
 * framed in an arch on the peach shelf with a honey circle behind it; the
 * categories follow as cards in rows of three with their counts, then the
 * best sellers on soft shelf cards, four promises, one category's row, the
 * shop's story in a round photo with a honey ring, more of the shop and a
 * terracotta sign-up card. The one memorable thing is the arch: every round
 * shape on the page answers it.
 *
 * Why it is not its pet neighbours: Gheit (`grocery-warm`) is type-led with a
 * ruled list, Sabaha (`sabaha`) a full-screen pool. Hodn is the only arched
 * hero and the only category cards in the industry. In the kids niche group
 * it keeps a bar header and a brand footer, unlike Kids Bold's.
 *
 * Design system (the tree template's palette and type, kept): white paper, a
 * peach `#f3e3d3` shelf, terracotta `#9c4a2f` buttons (white on it 6.1:1),
 * ink `#3a2a22`, muted `#74604f` (6.0:1 on white, 4.7:1 on the shelf), honey
 * `#e3a35f` for marks only. Lemonada headings over Almarai, soft 14px
 * corners, a 1360px container. The photos are scenes, so the product stage is
 * a 1:1 cover. Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const KIDS_WARM_KEY = "kids-warm";
export const RADIUS = 14;

export const THEME = {
  palette: ["#fbf3ec", "#f3e3d3", "#9c4a2f", "#e3a35f"],
  colors: {
    primary: "#9c4a2f",
    secondary: "#f3e3d3",
    background: "#ffffff",
    foreground: "#3a2a22",
    muted: "#74604f",
    border: "#e8d6c4",
    accent: "#e3a35f",
  },
  fonts: { heading: "Lemonada", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1360,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the peach shelf.
  productPage: {
    thumbs: "bottom",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
