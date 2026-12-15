/**
 * Beity's tokens (`beity`, the kitchen niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a well-stocked kitchen shop window. The first screen is a
 * slideshow of three wide banners (the table, prep, storage), each with its
 * words on a light panel and arrows at the sides; then the departments on
 * square captioned cards, the newest pieces on framed cards with category
 * chips over them, what sets the range apart on four icon cards, the
 * tableware row, the kitchen story beside its photo, more new pieces, the
 * promises and a one-line sign-up on the terracotta band. The one memorable
 * thing is the three banners turning like the shop's own window.
 *
 * Why it is not its neighbours in kitchen: Matbakh opens on a search box over
 * a wide photo, Sufra split edge to edge on the green band, Qahwa on a big
 * poster heading. Beity is the only slideshow, the only framed cards and the
 * only one-line footer in the industry.
 *
 * Design system (the tree template's palette and type, with its terracotta
 * deepened): white paper, a sand `#ede8df` shelf, a terracotta `#a14a25` for
 * buttons (white on it 6:1, 4.9:1 on the shelf; the tree's `#b4532a` held
 * 4.1:1 on the shelf), ink `#232220`, muted `#67625a` (6:1 on white, 5:1 on
 * the shelf), marigold `#f2c14e` for marks only. Readex Pro throughout, 12px
 * corners. The demo's photos are styled scenes, so a 4:5 frame filled edge
 * to edge keeps the cards alike. Motion: the slideshow and the kit's own
 * reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const BEITY_KEY = "beity";
export const RADIUS = 12;

export const THEME = {
  palette: ["#f8f6f2", "#ede8df", "#f2c14e", "#a14a25"],
  colors: {
    primary: "#a14a25",
    secondary: "#ede8df",
    background: "#ffffff",
    foreground: "#232220",
    muted: "#67625a",
    border: "#ddd5c8",
    accent: "#f2c14e",
  },
  fonts: { heading: "Readex Pro", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on the shelf.
  productPage: {
    thumbs: "side",
    band: "shelf",
    copy: { reviews: L("آراء المشترين", "Buyer reviews"), related: L("منتجات أخرى للمطبخ", "More for your kitchen") },
  },
  card: "classic",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
