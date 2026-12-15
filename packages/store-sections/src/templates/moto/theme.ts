/**
 * Moto's tokens (`moto`, the motorcycle niche, a Liquid theme on the kit,
 * F-146h).
 *
 * Concept: a riders' shop like a garage wall. The first screen sets the
 * words beside a white helmet resting on a bike; the categories follow as a
 * ruled index with their counts, then the riders' favourites on plain cards
 * on the warm-grey band, one sentence about the shop in big type, the
 * bike's own kit as a row, good-to-know questions in numbered rows, more of
 * the shop and a red sign-up strip. The one memorable thing is the ruled
 * index, set like a parts list.
 *
 * Why it is not its auto neighbours: Garage (`garage`) is a poster with a
 * sticker, Kawetch (`tyre`) a size search, Garagy (`garagy`) an indigo panel,
 * Zeina (`zeina`) a bento, Kahraba (`kahraba`) big type. Moto is the only
 * helmet photo beside the words and the only parts-list index.
 *
 * Design system (the tree template's palette and type, its red darkened for
 * contrast): white paper, a warm-grey `#ecebe8` shelf, racing red `#c42e1b`
 * buttons (white on it 5.6:1, 4.7:1 on the shelf; the tree's `#e23d28` gave
 * white 4.0:1), ink `#141414`, muted `#5c5a57` (6.9:1 on white, 5.8:1 on the
 * shelf), a pale red `#f9d3cc` for marks only. Changa throughout, tight 4px
 * corners. The photos are scenes, so the product stage is a 1:1 cover.
 * Motion: the kit's own reveals only.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const MOTO_KEY = "moto";
export const RADIUS = 4;

export const THEME = {
  palette: ["#f1f0ee", "#ecebe8", "#c42e1b", "#141414"],
  colors: {
    primary: "#c42e1b",
    secondary: "#ecebe8",
    background: "#ffffff",
    foreground: "#141414",
    muted: "#5c5a57",
    border: "#d6d3ce",
    accent: "#f9d3cc",
  },
  fonts: { heading: "Changa", body: "Changa" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo on the shelf.
  productPage: {
    surface: "shelf",
    thumbs: "side",
    headingCase: "upper",
    band: "shelf",
    copy: { reviews: L("آراء الراكبين", "Riders' reviews"), related: L("جهّز قبل الطريق", "Gear up before the ride") },
  },
  card: "compact",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
