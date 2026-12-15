/**
 * Bunn's tokens (`bunn`, the coffee beans niche, a Liquid theme on the kit, F-146h).
 *
 * Concept: a coffee lab's bench. The first screen is a collage of three
 * numbered, captioned photos (the beans, the dripper, the moka pots) beside
 * the words, like labelled samples on a bench; then the kinds as big
 * ruled rows, the most ordered on framed cards, a numbered brewing guide in
 * two ruled columns, one kind's row, the story on a wide band, the next best
 * sellers and a sign-up strip on roaster orange. Square corners throughout:
 * the lab is exact. The one memorable thing is the numbered samples.
 *
 * Why it is not its neighbours in sweets: Roast (`roast`) opens on a
 * full-screen photo of its drum; Halawa (`halawa`) on a tray with a ticket;
 * Mazaq (`grocery-luxe`) on a quiet video. Bunn is the minimal header with
 * the line footer, the only collage hero of the industry, big ruled
 * category rows and 0px corners.
 *
 * Design system (the tree look's, deepened): white paper, roaster orange
 * `#b53c0c` for buttons (white on it 5.8:1; the tree look's
 * `#d9480f` read 4.3:1 on white), ink `#1a1714`, an oat `#efebe4` shelf
 * (orange on it 4.9:1), muted `#5d564f`, peach `#ffd8a8` for marks only,
 * never text. Readex Pro throughout, square corners. Products whole on a
 * square white stage. Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { ThemeSpec } from "../kit/theme";

export const BUNN_KEY = "bunn";
export const RADIUS = 0;

export const THEME = {
  palette: ["#f4f1ec", "#efebe4", "#ffd8a8", "#b53c0c"],
  colors: {
    primary: "#b53c0c",
    secondary: "#efebe4",
    background: "#ffffff",
    foreground: "#1a1714",
    muted: "#5d564f",
    border: "#d8d0c3",
    accent: "#ffd8a8",
  },
  fonts: { heading: "Readex Pro", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs beside the photo, reviews on the brand band.
  productPage: { thumbs: "side", band: "brand", copy: { reviews: L("آراء محبي القهوة", "From coffee drinkers"), related: L("قد يعجبك أيضًا", "More to try") } },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
