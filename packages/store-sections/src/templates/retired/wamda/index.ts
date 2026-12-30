/**
 * Wamda (`wamda`): an alternate template of the `chargers-cables` niche (wall
 * and car chargers, cables, power banks, wireless chargers, adapters and
 * hubs), a Liquid theme on the kit (spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.2, wave W4).
 * No pack: its own content is the niche's, with its own photos
 * (`library-media/editions/chargers-cables-wamda/`). Motion level `refined`.
 * Its signature is the bespoke connector board (sections/connectors.ts); its
 * footer is its own too (sections/footer.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered and its photos are made. No React here.
 */
import { L } from "../../../designs/_kit";
import { defineTheme } from "../../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { WAMDA_KEY, THEME } from "./theme";

export { WAMDA_KEY };

export const WAMDA = defineTheme({
  ...THEME,
  key: WAMDA_KEY,
  version: 1,
  name: L("ومضة", "Wamda"),
  description: L(
    "متجر شواحن وكابلات بلون النحاس والرمادي: عنوان كبير بداخله صور صغيرة لأطراف الكابلات، أقسام في قائمة، ولوحة داكنة ترسم أشكال الأطراف وتفتح قسم كل طرف.",
    "A chargers and cables shop in copper and grey: a large heading with small photos of cable ends in it, categories in a list, and a dark board that draws each connector and opens its category.",
  ),
  category: "mobile-accessories",
  style: ["minimal", "bold"],
  sortOrder: 555,
  changelog: "Wamda v1.",
  motionLevel: "refined",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest products.
  primary: "newest",
});
