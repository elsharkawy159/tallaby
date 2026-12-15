/**
 * Hadaya (`hadaya`): the kids' gifts niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. The kids' gifts niche has no pack yet
 * (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { HADAYA_KEY, THEME } from "./theme";

export { HADAYA_KEY };

export const HADAYA = defineTheme({
  ...THEME,
  key: HADAYA_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree look.
  version: 6,
  name: L("هدايا", "Hadaya"),
  description: L(
    "متجر للأطفال: ملصق أزرق بكلمات كبيرة، أقسام في حلقات، الأكثر طلبًا وكلمات المناسبات المتحركة. لمتاجر ألعاب وكتب المناسبات.",
    "Kids' gift shop: a blue poster of big words, category rings, the most ordered and moving occasion words. For toy and book shops for every occasion.",
  ),
  category: "kids",
  style: ["playful"],
  sortOrder: 450,
  changelog: "Hadaya v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered, as the tree look's rail did.
  primary: "best-sellers",
});
