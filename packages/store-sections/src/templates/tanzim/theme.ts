/**
 * Tanzim's tokens (`tanzim`, the home organisation niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a labelled shelf. The first screen is a rounded panel on the page
 * with the words at the start and the jars standing on a stage beside them;
 * then the categories as a numbered two-column index, the most ordered
 * products on plain square cards with category chips over them, what every
 * product page states in four ruled numbered rows, one category's row, a
 * wide banner on the cool shelf, the questions in two columns, more best
 * sellers and a ruled one-line sign-up. The one memorable thing is the
 * numbered index: everything has its number and its place.
 *
 * Why it is not its neighbours in home: Marmar fills the screen with one
 * room, Mafrash splits it edge to edge, Rokn opens on a captioned collage,
 * Zarea on a bento of tiles. Tanzim is the only stage panel, the only
 * numbered category index, the only questions on the home and the only
 * one-line footer in the industry.
 *
 * Design system (the tree template's palette and type, with its sky blue
 * deepened): white paper, a cool `#eef0f3` shelf, a deep sky `#0369a1` for
 * buttons (white on it 5.9:1, 5.2:1 on the shelf; the tree's `#0ea5e9` held
 * white text at 2.8:1), ink `#1c2430`, muted `#566070` (6.3:1 on white, 5.6:1
 * on the shelf), ice blue `#bae6fd` for marks only. Alexandria throughout,
 * 16px corners. The pack's square packshots sit whole on a white 1:1 stage.
 * Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const TANZIM_KEY = "tanzim";
export const RADIUS = 16;

export const THEME = {
  palette: ["#fafafa", "#eef0f3", "#bae6fd", "#0369a1"],
  colors: {
    primary: "#0369a1",
    secondary: "#eef0f3",
    background: "#ffffff",
    foreground: "#1c2430",
    muted: "#566070",
    border: "#dfe3e8",
    accent: "#bae6fd",
  },
  fonts: { heading: "Alexandria", body: "Alexandria" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on the shelf.
  productPage: {
    thumbs: "side",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "compact",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
