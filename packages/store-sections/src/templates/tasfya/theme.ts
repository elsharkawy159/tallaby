/**
 * Tasfya's tokens (`tasfya`, the slippers & clogs niche, a Liquid theme on
 * the kit).
 *
 * Concept: a summer and home footwear shop set by the pool. The first screen
 * is a printed pool poster: a line on top, the pool-deck photo with a round
 * pink size sticker on its edge, then the giant headline (the editorial hero,
 * `poster`); then the types as a bento of rounded photos, the newest pairs on
 * soft aqua trays, "where will you wear them?" as big sentence links (the
 * trade's own section), the beach-towel photo on a two-tone band, and the
 * promises around one round photo. The one memorable thing is the sticker on
 * the poster.
 *
 * Why it is not its neighbours in shoes & bags: Shanta opens on a big
 * editorial heading beside a framed bag, Kasr on a shoe-box ticket, Ghorza on
 * a dark product stage, Nabd on a bento of tiles, Safar on a full-bleed photo
 * with a search box. Tasfya takes the poster hero, the bento categories, the
 * minimal header with the brand footer, shelf cards and 20px corners.
 *
 * Design system (the tree look's palette and type, kept): white paper, a
 * shallow-water aqua `#def2f1` for bands and the card trays, the deep end's
 * teal `#0a6077` for buttons (white on it 7:1), ink `#0c2a33`, muted
 * `#4f6a71` (5.9:1 on white, 5.1:1 on aqua), a pool-float pink `#ff8fab`
 * for the sticker and marks only. Baloo Bhaijaan 2 headings (round and soft,
 * moulded like a rubber clog) over Readex Pro. 20px corners, the curve of a
 * clog's toe. The pack's square packshots sit whole on a white 1:1 stage.
 * Motion: the kit's own reveals only.
 *
 * No React here.
 */
import { L } from "../../designs/_kit";
import { SLIPPERS_CLOGS } from "../editions/packs/shoes-bags/slippers-clogs";
import type { ThemeSpec } from "../kit/theme";

export const TASFYA_KEY = "tasfya";
export const RADIUS = 20;

export const THEME = {
  palette: ["#ffffff", "#def2f1", "#ff8fab", "#0a6077"],
  colors: {
    primary: "#0a6077",
    secondary: "#def2f1",
    background: "#ffffff",
    foreground: "#0c2a33",
    muted: "#4f6a71",
    border: "#cfe3e3",
    accent: "#ff8fab",
  },
  fonts: { heading: "Baloo Bhaijaan 2", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  motion: { reveal: true, hoverZoom: false },
  // The product page stays a library tree (kit README, "Product page"): thumbs under the photo, the reviews on the teal band.
  productPage: {
    thumbs: "bottom",
    band: "brand",
    copy: SLIPPERS_CLOGS.productPage?.copy ?? { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
  card: "framed",
} satisfies Pick<ThemeSpec, "palette" | "colors" | "fonts" | "radius" | "containerMaxWidth" | "productStage" | "motion" | "productPage" | "card">;
