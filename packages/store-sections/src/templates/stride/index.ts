/**
 * Stride (`stride`): the running niche's template, rebuilt as a Liquid theme
 * on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Khatwa, as before). The running niche has
 * no pack yet (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { STRIDE_KEY, THEME } from "./theme";

export { STRIDE_KEY };

export const STRIDE = defineTheme({
  ...THEME,
  key: STRIDE_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree look.
  version: 6,
  name: L("سترايد", "Stride"),
  description: L(
    "الجري والاستشفاء: صورة كبيرة عليها تذكرة، أقسام في بطاقات عريضة، الأكثر طلبًا وما تجده في صفحة كل منتج. لمتاجر أحذية الجري وأدوات التمرين.",
    "Running and recovery: a big photo with a ticket on it, wide category cards, the most ordered and what every product page lists. For running shoe and training gear shops.",
  ),
  category: "sports",
  style: ["bold"],
  sortOrder: 330,
  changelog: "Stride v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered.
  primary: "best-sellers",
});
