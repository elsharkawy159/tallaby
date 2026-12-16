/**
 * Sakina's tokens (`sakina`, the prayer essentials niche, a Liquid theme on
 * the kit; spec `docs/superpowers/specs/2026-12-16-three-new-niche-themes.md`,
 * "Sakina: prayer essentials").
 *
 * Concept: dawn light through an arched window. Prayer mats, misbahas,
 * lanterns and gift sets are often bought as gifts (Ramadan, Eid, a new
 * home), so the shop should feel calm, respectful and spacious, never loud.
 * The one memorable thing is the arch: the first screen's photo stands in a
 * tall arched window beside the words; everything after it is quiet geometry
 * on ivory, with one deep emerald band for the gift sets.
 *
 * Why it is none of its home siblings (Mafrash, Rokn, Zarea, Tanzim and the
 * luxe furniture look): it takes the centred header with the columns footer
 * (a pair no home theme uses), the split hero with the arched photo (Mafrash
 * fills its half, Tanzim sets a stage), the categories as a calm row of round
 * tiles, framed cards on a sand shelf, a geometric Kufi display face and an
 * ivory, emerald and gold palette.
 *
 * Design system (chosen with the frontend-design skill):
 * - Colour. Ivory page `#f8f5ee`; deep green-black ink `#18261f`; emerald
 *   `#0e4a37` for buttons, links, the cart count and the one dark band (white
 *   on it 10:1); a sand band `#eee5d3` for the product shelf; muted
 *   green-grey `#4f5b52` (6.4:1 on ivory, 5.5:1 on sand); a warm line
 *   `#ddd3bf`; gold `#b08a3e` for marks and hairlines only, never text on
 *   ivory (it is 3:1 there).
 * - Type. Reem Kufi headings, a geometric Kufi whose straight strokes echo
 *   the star patterns, used by no other released template, over Vazirmatn, a
 *   quiet, even sans for prices and body text. No letter-spacing or uppercase.
 * - Shape. 6px corners on cards and buttons: the arch carries the shape, the
 *   rest stays straight and still.
 * - Product stage. 1:1 contain on white: the packshots are square white
 *   studio photos, so every product sits whole on the same white stage inside
 *   its framed card.
 * - Motion. `refined`, slow: photo sections open with a curtain, headings
 *   blur in or appear word by word, the hero and the dark band drift a little
 *   on scroll. Nothing bounces; reduced motion is honoured by the platform.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const SAKINA_KEY = "sakina";
export const RADIUS = 6;

export const THEME = {
  palette: ["#f8f5ee", "#eee5d3", "#b08a3e", "#0e4a37"],
  colors: {
    primary: "#0e4a37",
    secondary: "#eee5d3",
    background: "#f8f5ee",
    foreground: "#18261f",
    muted: "#4f5b52",
    border: "#ddd3bf",
    accent: "#b08a3e",
  },
  fonts: { heading: "Reem Kufi", body: "Vazirmatn" },
  radius: RADIUS,
  containerMaxWidth: 1240,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the buy box flat on the
  // page, the reviews on the sand shelf.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  // The library grids' card: no cart button, the name and price centred, more air.
  card: "quiet",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
