/**
 * Toot (`kids-luxe`): the kids' books niche's template (a calm toy
 * boutique), rebuilt as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. The niche has no pack yet
 * (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KIDS_LUXE_KEY, THEME } from "./theme";

export { KIDS_LUXE_KEY };

export const KIDS_LUXE = defineTheme({
  ...THEME,
  key: KIDS_LUXE_KEY,
  // v3 (2026-12-15): a Liquid theme on the kit; v2 was the element-tree template.
  version: 3,
  name: L("توت", "Toot"),
  description: L(
    "متجر ألعاب هادئ: فيديو رف ألعاب خشبية، أنواع اللعب على ألواح ملوّنة، الأكثر طلبًا وتفاصيل كل منتج. لمتاجر الألعاب الخشبية والدمى والبازل.",
    "A calm toy boutique: a video of a wooden toy shelf, kinds of play on coloured panels, the most ordered and every product's details. For wooden toy, soft toy and puzzle shops.",
  ),
  category: "books",
  style: ["luxe", "minimal"],
  sortOrder: 1290,
  changelog: "Toot v3: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered toys, as the tree template's tabs did.
  primary: "best-sellers",
});
