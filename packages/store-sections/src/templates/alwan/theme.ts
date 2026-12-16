/**
 * Alwan's tokens (`alwan`, the art supplies niche, a Liquid theme on the kit;
 * design plan `docs/superpowers/specs/2026-12-16-five-more-niche-themes.md`,
 * "Alwan: art supplies").
 *
 * Concept: the studio table. Lots of white paper, wet paint and one big,
 * confident brushstroke of cobalt. Paints, brushes, canvases and sketchbooks
 * are bought by students, hobbyists and artists who want to see the colour
 * and the tool clearly, so the page stays white and quiet and lets the
 * photos carry the colour. The one memorable thing is the script headline:
 * the trade's name written huge in a hand-made Ruqaa, beside the photo of a
 * single cobalt stroke, like an artist's hand on the first screen.
 *
 * Why it is none of its books siblings: Hekaya (`hekaya`) opens on a split
 * hero on the brand colour with the centred header and the columns footer,
 * Doodle (`doodle`) on a bento mosaic with the bar header and the brand
 * footer, the children's books look (`kids-luxe`) on a full-screen video with
 * the minimal header and the line footer. Alwan is the only books theme with
 * the editorial hero (the heading beside one photo), the centred header with
 * the one-line footer, four portrait category tiles in a row, `centered`
 * cards and a script display face. It also takes none of Doodle's
 * stationery words: its niche is paint and canvas, not the office or school.
 *
 * Design system (frontend-design pass, then the contrast rules):
 * - Colour. White page `#ffffff`, violet-black ink `#232136` (a tinted ink,
 *   not the near-black default), cobalt `#2346d8` for buttons, links and the
 *   cart count (white on it 7.2:1), a warm paper band `#f1eee7` for the swatch
 *   wall and the soft sections (ink on it 13.5:1), a line `#e2dfd8`, a
 *   violet-grey `#5b5870` for muted text (6.8:1 on white, 5.9:1 on paper) and
 *   cadmium yellow `#f2c230` for marks only, never text (it does not reach kit
 *   sections anyway: `--sf-accent` is unset there). The photos carry every
 *   other colour.
 * - Type. Aref Ruqaa headings, a hand-made Ruqaa script that no other
 *   template uses, over Tajawal, a plain, even sans for names, prices and
 *   body text. No letter-spacing or uppercase.
 * - Shape. 10px corners: soft like a rounded brush, never pill-shaped.
 * - Product stage. 1:1 contain on white: the packshots are square white
 *   studio photos, so every tube, brush and canvas shows whole in one frame.
 * - Motion. Level `cinematic` (F-148a): the hero's words fade out as the page
 *   scrolls past, the category tiles wipe up in turn, the story's heading is
 *   written in word by word while its photo drifts, the swatch wall unmasks.
 *   Nothing moves on the header, footer or forms; reduced motion turns it off.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const ALWAN_KEY = "alwan";
export const RADIUS = 10;

export const THEME = {
  palette: ["#ffffff", "#f1eee7", "#f2c230", "#2346d8"],
  colors: {
    primary: "#2346d8",
    secondary: "#f1eee7",
    background: "#ffffff",
    foreground: "#232136",
    muted: "#5b5870",
    border: "#e2dfd8",
    accent: "#f2c230",
  },
  fonts: { heading: "Aref Ruqaa", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, the buy box on a
  // card, the reviews on the paper band.
  productPage: {
    thumbs: "side",
    surface: "card",
    band: "shelf",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("أدوات قد تحتاجها أيضًا", "Supplies you may also need") },
  },
  // The library grids' card: a large photo with the name under it.
  card: "editorial",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
