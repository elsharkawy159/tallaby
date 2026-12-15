/**
 * Core's tokens (`core`, the gym and fitness niche, a Liquid theme on the
 * kit, F-146h).
 *
 * Concept: a strength supplier's counter, black and square. The first screen
 * is a bento: the words, a kettlebell rack as the tall photo, the store's
 * first featured product ready to open, and a note in black; then the
 * training aisles as a numbered two-column index, the most ordered on plain
 * square cards on the grey shelf, a wide black band beside a home gym, the
 * dumbbells in a row, the specs every page lists, the next best sellers, four
 * promises and a black sign-up strip. The one memorable thing is the black.
 *
 * Why it is not its neighbours in sports: Koora (`koora`) opens on a green
 * poster, Stride (`stride`) on a ticket over a photo, Darraga (`darraga`)
 * split on burnt orange, Basecamp (`basecamp`) on a full desert night, Sukoon
 * (`yoga`) on a quiet studio beside its words. Core keeps the bar header and
 * the brand footer, in black.
 *
 * Design system (the tree look's, kept): white paper, a grey shelf `#e6e6e2`,
 * near-black `#101010` for ink and buttons (white on it 19:1), muted
 * `#5a5a58`, a hot red `#ff4d4d` for marks only, never text. Cairo
 * throughout, square corners. Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const CORE_KEY = "core";
export const RADIUS = 0;

export const THEME = {
  palette: ["#f4f4f2", "#e6e6e2", "#ff4d4d", "#101010"],
  colors: {
    primary: "#101010",
    secondary: "#e6e6e2",
    background: "#ffffff",
    foreground: "#101010",
    muted: "#5a5a58",
    border: "#d9d9d4",
    accent: "#ff4d4d",
  },
  fonts: { heading: "Cairo", body: "Cairo" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs beside the photo, upper-case headings.
  productPage: { surface: "flat", thumbs: "side", headingCase: "upper", band: "paper", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("معدات تكمّل الصالة", "Equipment to build out your gym") } },
  card: "compact",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
