/**
 * Siyyan (`siyyan`, «سيّان»): an alternate template of the womens-boutique
 * niche for women's matching sets and co-ords (two-piece sets, shirts and
 * blouses, trousers and skirts, knitwear), a Liquid theme on the kit with a
 * bespoke "the set and its pieces" section and its own two-halves footer
 * (`sections/`; spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md`,
 * ROADMAP F-148i, wave W2). The niche's primary stays Jouri; Siyyan takes no
 * pack and shows its own demo store and photos. Motion level `refined`
 * (F-148a).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SIYYAN_KEY, THEME } from "./theme";

export { SIYYAN_KEY };

export const SIYYAN = defineTheme({
  ...THEME,
  key: SIYYAN_KEY,
  version: 1,
  name: L("سيّان", "Siyyan"),
  description: L(
    "متجر أطقم نسائية من قطعتين: نصف بلون الزعفران بجانب صورة الأطقم، وقسم يعرض الطقم كاملًا مع قطعته العلوية والسفلية، وألوان رمادي أزرق فاتح.",
    "A women's matching sets shop: a saffron half beside the rail of sets, a section showing a set with its top and its bottom, on a pale blue-grey page.",
  ),
  category: "fashion",
  style: ["minimal", "bold"],
  // Beside Jouri, the niche's primary (1830), before Dafa (1900).
  sortOrder: 1840,
  changelog: "Siyyan v1.",
  motionLevel: "refined",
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
