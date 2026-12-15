/**
 * Bambino (`bambino`): the baby essentials niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Nono Baby, as before). The baby
 * essentials niche has no pack yet (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { BAMBINO_KEY, THEME } from "./theme";

export { BAMBINO_KEY };

export const BAMBINO = defineTheme({
  ...THEME,
  key: BAMBINO_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("بامبينو", "Bambino"),
  description: L(
    "مستلزمات الأطفال: افتتاحية هادئة بصورة في قوس، أقسام في دوائر، الأكثر طلبًا وما تكتبه صفحة كل منتج. لمتاجر ملابس المولود وألعابه.",
    "Baby essentials: a calm opening with an arched photo, round categories, the most ordered and what every product page lists. For baby clothes and toy shops.",
  ),
  category: "kids",
  style: ["playful", "warm"],
  sortOrder: 290,
  changelog: "Bambino v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered pieces, as the tree look's "parents' favourites" did.
  primary: "best-sellers",
});
