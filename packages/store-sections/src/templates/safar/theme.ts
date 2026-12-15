/**
 * Safar's tokens (`safar`, the backpacks & travel niche, a Liquid theme on
 * the kit; the niche has no pack yet, so the theme shows its own demo store).
 *
 * Concept: a trip outfitter's counter. The first screen is the camp itself,
 * a tent by a lake edge to edge under a scrim, the headline centred over it
 * and a search box for gear (the full hero with `search`); then the gear by
 * category on square tiles with their names on a card, the newest gear with
 * its name over the photo, what each kind of trip needs in three photo
 * columns, and a short letter. The one memorable thing is searching for gear
 * right on the camp photo.
 *
 * Why it is not its neighbours in shoes & bags: Shanta opens on a big
 * editorial heading, Kasr on a shoe-box ticket, Ghorza on a dark product
 * stage, Tasfya on a pool poster, Nabd on a bento of tiles. Safar takes the
 * full hero with a search box, the minimal header with the columns footer,
 * overlay cards and 6px corners.
 *
 * Design system (the tree look's palette and type, kept): white paper, a
 * sand `#ede6d8` for bands (lighter than the tree's `#e5dccb`, so the muted
 * text reads 5.6:1 on it), a burnt orange `#a14a08` for buttons (white on
 * it 6:1, 4.8:1 on the sand; a shade deeper than the tree's #b45309), a deep forest ink `#1f2a22`, muted `#565c4b`, a camp-light yellow
 * `#fcd34d` for marks only. Changa headings (condensed, like a trail sign)
 * over Cairo. 6px corners. The photos are scenes, so the product stage is a
 * 4:5 cover. Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const SAFAR_KEY = "safar";
export const RADIUS = 6;

export const THEME = {
  palette: ["#f3efe6", "#ede6d8", "#fcd34d", "#a14a08"],
  colors: {
    primary: "#a14a08",
    secondary: "#ede6d8",
    background: "#ffffff",
    foreground: "#1f2a22",
    muted: "#565c4b",
    border: "#d4c7ae",
    accent: "#fcd34d",
  },
  fonts: { heading: "Changa", body: "Cairo" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  productStage: { ratio: "4:5", fit: "cover" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, reviews on the shelf.
  productPage: {
    thumbs: "bottom",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("جهّز رحلتك", "Pack for your trip") },
  },
  card: "icon",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
