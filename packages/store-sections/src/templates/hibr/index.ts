/**
 * Hibr (`hibr`): the second alternate template of the `tshirts` niche (a
 * graphic-tee brand's printed T-shirts, long-sleeve tees, hoodies,
 * sweatshirts and tote bags, released in drops), a Liquid theme on the kit
 * (spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md`, wave W6).
 * No pack: its own content is the niche's, with its own photos
 * (`library-media/editions/tshirts-hibr/`). Motion level `cinematic`.
 * Its signature is the bespoke drop line (sections/print-line.ts), and it
 * closes on its own proof-sheet footer (sections/footer.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { HIBR_KEY, THEME } from "./theme";

export { HIBR_KEY };

export const HIBR = defineTheme({
  ...THEME,
  key: HIBR_KEY,
  version: 1,
  name: L("حبر", "Hibr"),
  description: L(
    "متجر تيشيرتات بتصاميم مطبوعة: لوح أحمر بجانب صورة تيشيرتات على حبل، والإصدار الجديد معلّق بمشابك على حبل، وصور من طاولة الطباعة.",
    "A printed tees shop: a red panel beside a photo of tees on a line, the new drop pegged on a cord, and photos from the print table.",
  ),
  category: "fashion",
  style: ["bold", "playful"],
  sortOrder: 36,
  changelog: "Hibr v1.",
  motionLevel: "cinematic",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest pieces.
  primary: "newest",
});
