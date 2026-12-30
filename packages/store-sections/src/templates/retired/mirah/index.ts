/**
 * Mirah (`mirah`): an alternate template of the `makeup` niche (lipsticks and
 * glosses, blush, eyeshadow, nail polish, foundation and concealer, mascara
 * and liners, brushes and sponges), a Liquid theme on the kit (spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md`, wave W5). No pack:
 * its own content is the niche's, with its own photos
 * (`library-media/editions/makeup-mirah/`). Motion level `refined`.
 * Its signature is the bespoke shade wall (sections/shade-wall.ts); its footer
 * is its own too (sections/footer.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered and its photos are made. No React here.
 */
import { L } from "../../../designs/_kit";
import { defineTheme } from "../../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { MIRAH_KEY, THEME } from "./theme";

export { MIRAH_KEY };

export const MIRAH = defineTheme({
  ...THEME,
  key: MIRAH_KEY,
  version: 1,
  name: L("مرآة", "Mirah"),
  description: L(
    "متجر مكياج بألوان الكواليس: لوح بنفسجي عليه المنتجات على مسرح، أقسام في بطاقات طويلة، وجدار ألوان يجمع الدرجات في مجموعات ويربط كل مجموعة بقسمها.",
    "A makeup shop in backstage violet: products on a stage on an ultraviolet panel, categories in tall cards, and a shade wall that groups the colours and links each family to its category.",
  ),
  category: "beauty",
  style: ["bold", "luxe"],
  sortOrder: 1335,
  changelog: "Mirah v1.",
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
