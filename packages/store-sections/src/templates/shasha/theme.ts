/**
 * Shasha's tokens (`shasha`, the small appliances and electronics niche, a
 * Liquid theme on the kit, F-146h).
 *
 * Concept: an electronics megastore window. The first screen is one big
 * campaign photo with a numbered paper ticket on its corner and two side
 * campaigns beside it (the tree look's three-banner carousel, all on one
 * screen); the categories follow as a numbered index in two columns, the
 * most ordered devices on plain cards, what each kind of device is for in
 * ruled columns, the store's 1st category as a row, one wide story photo, the
 * next best sellers and an order-help panel. The one memorable thing is the
 * ticket on the campaign photo with its two side campaigns.
 *
 * Why it is not its electronics neighbours: TechHub (`techhub`) opens on a
 * search panel, Arena (`arena`) on a dark full-bleed screen, Zaki (`zaki`) on
 * a split panel, Electronics Luxe on a video and Saa (`saa`) on a bento of
 * tiles. Shasha is the only ticket hero, the only minimal header with the
 * one-line footer and the only numbered category index.
 *
 * Design system (the tree look's, kept): white paper, a cool `#e8ecf2`
 * shelf, slate ink `#0f172a`, a strong blue `#1d4ed8` for buttons (white on
 * it 6.7:1, 5.6:1 on the shelf), muted `#5b6576` (6:1 on white, 5:1 on the
 * shelf) and a yellow `#facc15` for marks only, never text. Cairo
 * throughout, 10px corners. Devices sit whole on a square white stage.
 * Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const SHASHA_KEY = "shasha";
export const RADIUS = 10;

export const THEME = {
  palette: ["#f5f7fa", "#e8ecf2", "#facc15", "#1d4ed8"],
  colors: {
    primary: "#1d4ed8",
    secondary: "#e8ecf2",
    background: "#ffffff",
    foreground: "#0f172a",
    muted: "#5b6576",
    border: "#d8dee8",
    accent: "#facc15",
  },
  fonts: { heading: "Cairo", body: "Cairo" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on the shelf.
  productPage: { thumbs: "side", band: "shelf", copy: { reviews: L("آراء المستخدمين", "Customer reviews"), related: L("أجهزة تكمّل جهازك", "Pairs well with this") } },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
