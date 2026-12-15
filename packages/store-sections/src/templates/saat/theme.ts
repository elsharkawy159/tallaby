/**
 * Saat's tokens (`saat`, the watches niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a watch on its stand. The first screen is split in two: a
 * midnight-blue half with the words, read like a dial, beside one watch
 * standing on a white stage; the categories follow in round bezel rings,
 * the watches on steel trays, and the trade's own moment is the campaign: a
 * big photo of the smartwatch beside a slim list of the smart and sport row.
 * Hairline cells close it, like a watch box's lid and base.
 *
 * Kept from the tree look (v7): the palette (midnight dial, brushed steel,
 * a seconds-hand red for marks), Noto Kufi Arabic over Noto Sans Arabic and
 * the crisp 4px corners.
 *
 * Why it is not its neighbours: Masa (`jewelry-luxe`) is a dark inset
 * window; Karat (`karat`) a poster; Kholkhal (`kholkhal`) a lilac arch. Saat
 * is the only brand-coloured split with the product on a stage, the only
 * ring tiles and the only photo campaign beside product rows.
 *
 * - Colour. White paper, a steel `#e8ebef` shelf, ink `#141c2e`, midnight
 *   `#16264a` for buttons and the hero half (white on it is 14:1), muted
 *   `#566072` (6.4:1 on white, 5.5:1 on the shelf), red `#c2362b` for marks only.
 * - Type. Noto Kufi Arabic, geometric like the indices on a dial, for
 *   headings; Noto Sans Arabic for text.
 * - Product stage. 1:1 contain on white.
 * - Motion. The kit's own reveals; no hover zoom.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const SAAT_KEY = "saat";
export const RADIUS = 4;

export const THEME = {
  palette: ["#ffffff", "#e8ebef", "#c2362b", "#16264a"],
  colors: {
    primary: "#16264a",
    secondary: "#e8ebef",
    background: "#ffffff",
    foreground: "#141c2e",
    muted: "#566072",
    border: "#d6dbe2",
    accent: "#c2362b",
  },
  fonts: { heading: "Noto Kufi Arabic", body: "Noto Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): flat, thumbs beside the photo, an outline buy button.
  productPage: {
    surface: "flat",
    thumbs: "side",
    button: "outline",
    band: "paper",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("ساعات أخرى قد تعجبك", "More watches you may like") },
  },
  card: "editorial",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
