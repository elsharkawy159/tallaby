/**
 * Tibr's tokens (`jewelry-warm`, the belts and wallets niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a small leather workshop. The first screen is a cordovan band
 * with the heading set large in a book hand beside one framed photo of the
 * bench; the categories carry their name on a paper tag over the photo, the
 * pieces sit on plain cards, and the section of its own is the care corner:
 * four ticked habits beside a photo of the tools, because leather is bought
 * to last.
 *
 * Kept from the tree look (v5): the palette (white paper, cordovan, canvas
 * grey, brass), Noto Naskh Arabic over IBM Plex Sans Arabic, the crisp 6px
 * corners and the 1280px container.
 *
 * Why it is not its neighbours: Masa (`jewelry-luxe`) is a dark inset window
 * with ruled cells and a centred header; Zahra (`zahra`) a teal collage;
 * Fadda (`fadda`) oversized type on white. Tibr is the only brand-coloured
 * editorial hero, the only tagged tiles and the only care checklist.
 *
 * - Colour. White paper, a canvas `#e3e6e0` shelf, ink `#2a1d17`, cordovan
 *   `#5b2a22` for buttons and bands (white on it is 12:1), muted `#695e57`
 *   (6.2:1 on white, 4.9:1 on the shelf), brass `#a87b2f` for marks only.
 * - Type. Noto Naskh Arabic, a calm book hand, for headings; IBM Plex Sans
 *   Arabic for text.
 * - Product stage. 1:1 contain on white (the tree look had a 1:1 cover; its
 *   own demo is now the pack's white packshots).
 * - Motion. The kit's own reveals; no hover zoom.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const JEWELRY_WARM_KEY = "jewelry-warm";
export const RADIUS = 6;

export const THEME = {
  palette: ["#ffffff", "#e3e6e0", "#5b2a22", "#a87b2f"],
  colors: {
    primary: "#5b2a22",
    secondary: "#e3e6e0",
    background: "#ffffff",
    foreground: "#2a1d17",
    muted: "#695e57",
    border: "#d8d5ce",
    accent: "#a87b2f",
  },
  fonts: { heading: "Noto Naskh Arabic", body: "IBM Plex Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the shelf.
  productPage: {
    thumbs: "bottom",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "classic",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
