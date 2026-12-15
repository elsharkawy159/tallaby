/**
 * Koora (`koora`): the football niche's template, rebuilt as a Liquid theme
 * on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. The football niche has no pack yet
 * (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KOORA_KEY, THEME } from "./theme";

export { KOORA_KEY };

export const KOORA = defineTheme({
  ...THEME,
  key: KOORA_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("كورة", "Koora"),
  description: L(
    "أدوات كرة القدم للفرق: ملصق أخضر بكلمات كبيرة، أقسام بالصور، الأكثر طلبًا وخطوات طلب فريق كامل. لمتاجر الأطقم والكرات وأدوات التمرين.",
    "Football gear for teams: a green poster of big words, photo categories, the most ordered and the steps to order for a whole team. For kit, ball and training gear shops.",
  ),
  category: "sports",
  style: ["bold"],
  sortOrder: 920,
  changelog: "Koora v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows what teams order most.
  primary: "best-sellers",
});
