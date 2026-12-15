/**
 * TechHub's tokens (`techhub`, the mobiles niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a device counter you search first. The first screen is a grey
 * panel with one question over the store's search box (no photo: the search
 * is the hero); then the departments as an index of ruled rows, the most
 * ordered devices on centred cards with the categories as underlined links
 * over them, the brands the shop carries as wordmark tiles, the phones as a
 * swipe row, a wide showroom photo, and what every product page lists as
 * ruled lines. The one memorable thing is the search panel.
 *
 * Why it is not its neighbours in electronics: Arena (`arena`) is a dark
 * full-bleed game room; Zaki (`zaki`) a calm split; Electronics Luxe a video
 * hero; Saa a bento; Shasha a ticket mosaic. TechHub takes the bar header
 * with the columns footer, the search panel, the index list and centred cards.
 *
 * Design system (the tree look's, kept): white paper, ink `#14171c`, an
 * electric blue `#1f5cff` for buttons (white on it 5.4:1), a cool `#eceff3`
 * shelf, muted `#555d69` (6.6:1 on white, 5.7:1 on the shelf), a yellow
 * `#ffd23f` for marks only, never text. Cairo headings over IBM Plex Sans
 * Arabic, 12px corners. The products sit whole on a square white stage.
 * Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const TECHHUB_KEY = "techhub";
export const RADIUS = 12;

export const THEME = {
  palette: ["#f6f7f9", "#ffd23f", "#1f5cff", "#14171c"],
  colors: {
    primary: "#1f5cff",
    secondary: "#eceff3",
    background: "#ffffff",
    foreground: "#14171c",
    muted: "#555d69",
    border: "#dde1e7",
    accent: "#ffd23f",
  },
  fonts: { heading: "Cairo", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on the shelf.
  productPage: { thumbs: "side", band: "shelf", copy: { reviews: L("تقييمات المشترين", "Buyer reviews"), related: L("أجهزة وملحقات مشابهة", "Similar devices and accessories") } },
  card: "compact",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
