/**
 * Stride's tokens (`stride`, the running niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a race ticket. The first screen is a big photo of running shoes on
 * grass with a paper ticket on its corner (number, words, button) and two
 * small campaign tiles beside it; then the three kinds as wide photo cards,
 * the most ordered on shelf cards with category chips, what every product
 * page lists beside a photo of ropes and weights, the recovery gear in a row,
 * four promises, the next best sellers and a split sign-up on the petrol
 * band. The one memorable thing is the ticket.
 *
 * Why it is not its neighbours in sports: Core (`core`) opens on a black
 * bento, Koora (`koora`) on a green poster, Darraga (`darraga`) split on burnt
 * orange, Basecamp (`basecamp`) on a full desert night, Sukoon (`yoga`) on a
 * quiet studio. Stride keeps the centred header and the columns footer.
 *
 * Design system (the tree look's, kept): white paper, a cool mint shelf
 * `#e3ece8`, one deep petrol `#14303b` for ink and buttons (white on it
 * 13.9:1), muted `#4f656d`, a lime `#c8f26b` for marks only, never text.
 * Alexandria throughout, round 20px corners. Motion: the kit's own reveals
 * only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const STRIDE_KEY = "stride";
export const RADIUS = 20;

export const THEME = {
  palette: ["#f6f8f6", "#e3ece8", "#c8f26b", "#14303b"],
  colors: {
    primary: "#14303b",
    secondary: "#e3ece8",
    background: "#ffffff",
    foreground: "#14303b",
    muted: "#4f656d",
    border: "#d6e1dc",
    accent: "#c8f26b",
  },
  fonts: { heading: "Alexandria", body: "Alexandria" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): a card, thumbs under the photo, the petrol band.
  productPage: { surface: "card", thumbs: "bottom", band: "brand", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("منتجات لتمرينك القادم", "Gear for your next run") } },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
