/**
 * Farha (`farha`): the toys niche's template, rebuilt as a Liquid theme on
 * the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. The toys niche has no pack yet
 * (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { FARHA_KEY, THEME } from "./theme";

export { FARHA_KEY };

export const FARHA = defineTheme({
  ...THEME,
  key: FARHA_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("فرحة", "Farha"),
  description: L(
    "متجر ألعاب: واجهة متحركة بثلاث صور، أقسام في بطاقات، الألعاب الأكثر طلبًا وشريط أحمر عريض. لمتاجر المكعبات وألعاب التمثيل والكتب.",
    "Toy store: a moving three-scene window, category cards, the most ordered toys and a wide red band. For block, pretend play and book shops.",
  ),
  category: "kids",
  style: ["playful"],
  sortOrder: 1080,
  changelog: "Farha v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered toys, as the tree look's bento did.
  primary: "best-sellers",
});
