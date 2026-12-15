/**
 * Darraga (`darraga`): the cycling niche's template, rebuilt as a Liquid theme
 * on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Darraga Bikes, as before). The cycling
 * niche has no pack yet (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { DARRAGA_KEY, THEME } from "./theme";

export { DARRAGA_KEY };

export const DARRAGA = defineTheme({
  ...THEME,
  key: DARRAGA_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("عجلة", "Darraga"),
  description: L(
    "دراجات المدينة: نصف برتقالي بجوار صورة دراجتين، أقسام في دوائر، الأكثر طلبًا وما تحتاجه قبل أول مشوار. لمتاجر الدراجات والخوذ والإكسسوارات.",
    "City cycling: an orange half beside two bikes, round categories, the most ordered and what to have before the first ride. For bike, helmet and accessory shops.",
  ),
  category: "sports",
  style: ["bold"],
  sortOrder: 930,
  changelog: "Darraga v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered, as the tree look's essentials list did.
  primary: "best-sellers",
});
