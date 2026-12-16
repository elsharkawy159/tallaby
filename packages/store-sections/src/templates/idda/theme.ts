/**
 * Idda's tokens (`idda`, the tools and hardware niche, a Liquid theme on the
 * kit; design plan `docs/superpowers/specs/2026-12-16-three-new-niche-themes.md`,
 * "Idda: tools and hardware").
 *
 * Concept: the workshop pegboard. Everything has its place, hung by its
 * shape, strong and exact. The first screen is a poster: a top line, the
 * workbench photo in a wide frame and the trade's name set huge under it in a
 * heavy square Kufi. Then the categories hang four across like tools on a
 * pegboard, their names on the photos; the most ordered tools sit on plain
 * square cards in a tight grid; the shop's shelves; one aisle as a row; the
 * power tools as slim rows beside the workbench photo; more of the shop;
 * three plain promises; a sign-up on the plywood band. The one memorable
 * thing is the poster's giant word.
 *
 * Why it is not its home siblings: Mafrash (`mafrash`) opens on a split hero
 * with a bar header and column footer, Rokn (`rokn`) on a collage with a
 * centred header and brand footer, Tanzim (`tanzim`) on a split stage with a
 * bar header and line footer, Zarea (`zarea`) on a bento with a minimal
 * header and column footer, the furniture template on a full-bleed photo with
 * a bar header and brand footer; Sakina (`sakina`) is an arched split hero.
 * Idda is the only home theme with the editorial poster, the minimal header
 * with the one-line footer, plain square cards, 2px corners and a Kufam
 * heading. It is also not Garage (automotive), which sets its poster on a
 * black band: Idda's poster sits on the light concrete page.
 *
 * Design system (frontend-design pass, then the contrast rules):
 * - Colour. Concrete page `#f1f1ee`, charcoal ink `#1f2328`, a plywood band
 *   `#e4d2b4` for the soft sections, a line `#d5d6d2`, steel `#525960` for
 *   muted text (6.3:1 on the page, 4.8:1 on the plywood: the plan's
 *   `#5b636b` is 4.1:1 on the plywood, so it is one step darker), and safety
 *   yellow `#f5b800` as the accent. The plan asked for yellow buttons with
 *   ink text, but a template's `primary` is also its link, price and heading
 *   colour and must carry white text (`testLiquidTemplate`, design-system
 *   contrast rules), and yellow is 1.6:1 on the page. So the buttons and the
 *   cart count are charcoal with white text (15.8:1) and the yellow is the
 *   accent (ink on it 8.8:1, checked in idda.test.ts) and, above all, the
 *   tools themselves: every photo carries it. Light on purpose: not the
 *   near-black-with-one-bright-accent default.
 * - Type. Kufam headings, a heavy square Kufi with an engineered feel that no
 *   other template uses, over Zain, a plain modern sans for names, prices and
 *   specs. No letter-spacing or uppercase.
 * - Shape. 2px corners: sharp, like steel. Cards are plain, photos square.
 * - Product stage. 1:1 contain on white: the packshots are white studio
 *   shots, so every tool shows whole in one frame.
 * - Motion. Level `cinematic` (F-148a): the poster's copy fades out as it
 *   leaves; tiles wipe up in turn and the story photo unmasks and drifts;
 *   product headings and cards scale in. Nothing moves on the header, footer
 *   or forms, and reduced motion turns it all off.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const IDDA_KEY = "idda";
export const RADIUS = 2;

export const THEME = {
  palette: ["#f1f1ee", "#e4d2b4", "#f5b800", "#1f2328"],
  colors: {
    primary: "#1f2328",
    secondary: "#e4d2b4",
    background: "#f1f1ee",
    foreground: "#1f2328",
    muted: "#525960",
    border: "#d5d6d2",
    accent: "#f5b800",
  },
  fonts: { heading: "Kufam", body: "Zain" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the buy box flat on the
  // page, the reviews on the charcoal band.
  productPage: {
    thumbs: "bottom",
    surface: "flat",
    band: "brand",
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("أدوات أخرى", "More tools") },
  },
  card: "outline",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
