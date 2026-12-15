/**
 * Atheer's tokens (`electronics-luxe`, the audio niche, a Liquid theme on the
 * kit, F-146h).
 *
 * Concept: a listening room in a quiet gallery. The first screen is a short
 * video of white headphones on a metal stand, the words centred over it;
 * then the devices as round photos, the most ordered on plain cards on a
 * cool shelf, a white desk beside what every device's page lists, one
 * category as a swipe row, a wide banner, more of the shop, and a letter-like
 * sign-up with the topics to choose. The one memorable thing is the moving
 * headphones in the first screen, calm and slow.
 *
 * Why it is not its neighbours in electronics: Arena (`arena`) is a dark
 * full-screen still with near-black bands; Zaki (`zaki`) a pale green split
 * with a panel. Atheer keeps the centred header with the one-line footer,
 * the video banner, round category photos and plain cards.
 *
 * Design system (the tree look's, kept): white paper, a cool `#eceef2`
 * shelf, graphite `#1c1f24` for buttons (white on it 16:1), ink `#121418`,
 * muted `#5d6470` (6.1:1 on white, 5.2:1 on the shelf), a steel blue
 * `#5b6b82` for marks only. Noto Kufi Arabic headings over IBM Plex Sans
 * Arabic, near-square 4px corners and a wide 1440px container. Square white
 * stage for the products. Motion: the video (muted, paused for reduced
 * motion by the kit) and the kit's reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const ELECTRONICS_LUXE_KEY = "electronics-luxe";
export const RADIUS = 4;

export const THEME = {
  palette: ["#f6f7f9", "#eceef2", "#1c1f24", "#5b6b82"],
  colors: {
    primary: "#1c1f24",
    secondary: "#eceef2",
    background: "#ffffff",
    foreground: "#121418",
    muted: "#5d6470",
    border: "#dde1e7",
    accent: "#5b6b82",
  },
  fonts: { heading: "Noto Kufi Arabic", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs under the photo, reviews on the paper.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "paper",
    copy: { reviews: L("آراء عملائنا", "What our customers say"), related: L("يكمّل جهازك", "Goes with your device") },
  },
  card: "editorial",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
