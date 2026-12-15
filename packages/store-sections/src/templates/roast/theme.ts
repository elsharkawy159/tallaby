/**
 * Roast's tokens (`roast`, a coffee roaster, a Liquid theme on the kit, F-146h).
 *
 * Concept: the roaster's drum. The first screen is the drum photo edge to
 * edge and most of the screen tall, the words at the start over its scrim;
 * then the kinds of coffee as ringed photos in one row, the most ordered on
 * shelf cards over a soft band, bean to cup in four numbered steps under a
 * wide photo, one kind's row, the promises, the next newest and a big
 * sign-up on dark roast brown. The one memorable thing is the drum.
 *
 * Why it is not its neighbours in sweets: Halawa (`halawa`) is a tray with a
 * paper ticket; Bunn (`bunn`) a big word behind one product on square
 * corners; Mazaq (`grocery-luxe`) a quiet video, centred. Roast is the
 * centred header with the brand footer, the only full-screen photo hero of
 * the industry, ringed kinds and shelf cards.
 *
 * Design system (the tree look's, kept): white paper, dark roast `#2a1a12`
 * for buttons and ink (white on it 16.7:1), a latte `#ecdcc6` shelf, muted
 * `#6b5546` (5.2:1 on the shelf), caramel `#e39a4b` for marks only, never
 * text. Lalezar display type over Tajawal, 14px corners. Products as scenes
 * on a 1:1 cover frame. Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const ROAST_KEY = "roast";
export const RADIUS = 14;

export const THEME = {
  palette: ["#f7efe4", "#ecdcc6", "#e39a4b", "#2a1a12"],
  colors: {
    primary: "#2a1a12",
    secondary: "#ecdcc6",
    background: "#ffffff",
    foreground: "#2a1a12",
    muted: "#6b5546",
    border: "#e2cfb5",
    accent: "#e39a4b",
  },
  fonts: { heading: "Lalezar", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, the buy box on a card.
  productPage: { surface: "card", thumbs: "side", band: "paper", copy: { reviews: L("رأي شاربي القهوة", "What coffee drinkers say"), related: L("أنواع أخرى للتجربة", "More coffees to try") } },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
