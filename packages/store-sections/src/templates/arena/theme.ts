/**
 * Arena's tokens (`arena`, the PC gaming niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a gaming room with the lights off. The first screen is one desk
 * photo edge to edge under a dark scrim, the words on the wall; then the
 * kinds of gear as square photo tiles with their names on them, the store's
 * most ordered gear on soft shelf panels, a near-black band with the setup
 * photo, one category as a swipe row, four promises, more gear, and a
 * near-black sign-up band with the player's interests as chips. The one
 * memorable thing is the near-black bands that frame the page like a dark
 * room: hero, setup band, sign-up and footer.
 *
 * Why it is not its neighbours in electronics: Zaki (`zaki`) is a pale green
 * split with the photo in a panel; Atheer (`electronics-luxe`) a quiet video
 * banner over graphite; TechHub a search-first page. Arena keeps the
 * centred header with the near-black brand footer, the full-screen photo
 * hero, tiles with the name on the photo and shelf cards.
 *
 * Design system: the tree look's near-black, violet and lime, turned so the
 * kit's contrast rule holds (a theme's buttons carry white text, and its
 * ink, buttons and muted text must read on both the page and its shelf, so a
 * dark page cannot pass): the near-black `#0f1117` is now the ink and the
 * brand colour (white on it 19:1), drawn as the bands, the footer and the
 * buttons; the page is a cool white `#f6f7fa` with an `#e9ebf2` shelf; muted
 * `#4a5063` (7.6:1 on the page, 6.8:1 on the shelf); the violet `#7c5cff`
 * and the lime `#c6ff4d` are marks only, never text. Changa throughout (a
 * condensed display face, like a scoreboard), 10px corners. Square white
 * stage for the products. Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const ARENA_KEY = "arena";
export const RADIUS = 10;

export const THEME = {
  palette: ["#0f1117", "#f6f7fa", "#7c5cff", "#c6ff4d"],
  colors: {
    primary: "#0f1117",
    secondary: "#e9ebf2",
    background: "#f6f7fa",
    foreground: "#0f1117",
    muted: "#4a5063",
    border: "#d9dce6",
    accent: "#7c5cff",
  },
  fonts: { heading: "Changa", body: "Changa" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): a shelf buy column, reviews on the shelf.
  productPage: { thumbs: "bottom", surface: "shelf", band: "shelf", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") } },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
