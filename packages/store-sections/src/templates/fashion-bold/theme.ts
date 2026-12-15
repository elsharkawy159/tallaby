/**
 * Alwan's tokens (`fashion-bold`, the pants-jeans niche, a Liquid theme on
 * the kit, F-146h).
 *
 * Concept: a denim waistband patch. The first screen is a ticket: one big
 * photo of rolled jeans with the words on a white card pinned over it, and
 * two smaller photos beside it, numbered like the cuts on a size label. After
 * it: tall category cards, the best sellers on white trays, the fabric story
 * on an indigo panel and the fit in three numbered steps with a photo each.
 * The one memorable thing is the ticket hero and its numbered photos.
 *
 * Why it is not its fashion neighbours: Hareer (`fashion-luxe`, same niche
 * group) is an editorial lookbook with a centred header, a brand footer and a
 * serif; Nawl (`fashion-warm`) a linen split hero with a minimal header.
 * Alwan takes the bar header, the columns footer, the mosaic ticket hero, a
 * heavy poster face and 18px corners.
 *
 * Design system (frontend-design skill):
 * - Colour. White paper `#ffffff`, deep indigo `#1e2b5f` for buttons and
 *   panels (white on it 13.2:1), a pale chambray shelf `#e8edf6`, indigo ink
 *   `#141a33`, muted `#555c76` (6.6:1 on white, 5.8:1 on the shelf), a
 *   hairline `#d6dceb` and the gold of top-stitching `#d9a441` for marks only.
 * - Type. Lalezar headings (a heavy poster face, like a stamped patch) over
 *   IBM Plex Sans Arabic, plain and technical for sizes in centimetres.
 * - Shape. 18px corners, a 1300px container.
 * - Product stage. The pants-jeans pack's (its content is the theme's own).
 * - Motion. The kit's own: the hero's words rise once; nothing else moves.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import { PANTS_JEANS } from "../editions/packs/fashion/pants-jeans";
import type { ThemeSpec } from "../kit/theme";

export const FASHION_BOLD_KEY = "fashion-bold";
export const RADIUS = 18;

export const THEME = {
  palette: ["#ffffff", "#e8edf6", "#1e2b5f", "#d9a441"],
  colors: {
    primary: "#1e2b5f",
    secondary: "#e8edf6",
    background: "#ffffff",
    foreground: "#141a33",
    muted: "#555c76",
    border: "#d6dceb",
    accent: "#d9a441",
  },
  fonts: { heading: "Lalezar", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1300,
  productStage: PANTS_JEANS.productStage!,
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on an indigo band.
  productPage: {
    thumbs: "side",
    band: "brand",
    copy: PANTS_JEANS.productPage?.copy ?? { reviews: L("آراء العملاء", "Customer reviews"), related: L("بناطيل قد تعجبك", "Trousers you may like") },
  },
  card: "compact",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
