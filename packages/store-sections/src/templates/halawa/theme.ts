/**
 * Halawa's tokens (`halawa`, the oriental sweets niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: the sweets counter's ticket. The first screen is one big tray
 * photo with a paper ticket over it holding the words, two smaller photos
 * beside it captioned like the labels on a sweets counter; then the kinds as
 * round photos in one row, the most ordered on centred cards, the story on a
 * two-tone band, one kind's row, how the sweets are kept in ticked columns,
 * the next best sellers and a big sign-up on the light caramel. The one
 * memorable thing is the ticket over the tray.
 *
 * Why it is not its neighbours in sweets: Roast (`roast`) opens on one dark
 * full-screen photo; Bunn (`bunn`) on a big word behind a product; Mazaq
 * (`grocery-luxe`) on a quiet video. Halawa is the bar header with the
 * columns footer, the only ticket hero of the industry and centred cards.
 *
 * Design system (the tree look's, deepened): white paper, caramel `#9c4807`
 * for buttons (white on it 6.3:1; the tree look's `#b45309` read 4.2:1 on the
 * shelf), ink `#2e1a0c`, a honey cream `#fbe9cf` shelf, muted `#6b5440`,
 * honey `#f9c74f` for marks only, never text. Lalezar headings over Tajawal,
 * round 20px corners. Products as scenes on a 1:1 cover frame (trays are
 * photographed whole). Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const HALAWA_KEY = "halawa";
export const RADIUS = 20;

export const THEME = {
  palette: ["#fff9f0", "#fbe9cf", "#f9c74f", "#9c4807"],
  colors: {
    primary: "#9c4807",
    secondary: "#fbe9cf",
    background: "#ffffff",
    foreground: "#2e1a0c",
    muted: "#6b5440",
    border: "#f0d7b2",
    accent: "#f9c74f",
  },
  fonts: { heading: "Lalezar", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): the buy box on the shelf, reviews on the paper.
  productPage: { surface: "shelf", thumbs: "bottom", band: "paper", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("أكمل طلبك", "Complete your order") } },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
