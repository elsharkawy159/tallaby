/**
 * Zay's tokens (`zay`, the menswear niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: the weekday kit laid out on a shelf. The first screen is a
 * three-photo collage of the week's pieces, numbered 01 to 03 with their
 * names, beside the words; then the categories in big type as an index, the
 * week's shelf on centred cards, and a calm grey paper that lets navy carry
 * the actions. The one memorable thing is the numbered collage.
 *
 * Why it is not its fashion neighbours: Hareer is an editorial lookbook,
 * Streetwear a poster on black, Vella a centred full-screen photo; Zay takes
 * the collage hero, the categories as a type index (`collectionList` "big"),
 * centred cards, a ruled promises row, the centred header and the one-line
 * footer.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, a cool grey shelf `#e5e7eb`, near-black ink
 *   `#111827`, navy `#1f3a5f` for buttons and marks (white on it 11.4:1), muted
 *   slate `#4b5563` (7.6:1 on white, 6.0:1 on the shelf), a hairline `#d1d5db`
 *   and a periwinkle accent `#c7d2fe` for marks only.
 * - Type. Readex Pro throughout, one family, upright and plain like a label.
 * - Shape. 4px corners: sharp, not hard. A 1280px container.
 * - Product stage. 1:1 cover; the menswear pack sets 1:1 contain on white.
 * - Motion. The kit's own: the hero's words rise once; nothing else moves.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const ZAY_KEY = "zay";
export const RADIUS = 4;

export const THEME = {
  palette: ["#f3f4f6", "#e5e7eb", "#c7d2fe", "#1f3a5f"],
  colors: {
    primary: "#1f3a5f",
    secondary: "#e5e7eb",
    background: "#ffffff",
    foreground: "#111827",
    muted: "#4b5563",
    border: "#d1d5db",
    accent: "#c7d2fe",
  },
  fonts: { heading: "Readex Pro", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on a navy band.
  productPage: { thumbs: "side", band: "brand", copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") } },
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
