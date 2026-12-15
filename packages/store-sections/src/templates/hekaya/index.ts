/**
 * Hekaya (`hekaya`): the books niche's template, rebuilt as a Liquid theme on
 * the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. The books niche has no pack yet
 * (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { HEKAYA_KEY, THEME } from "./theme";

export { HEKAYA_KEY };

export const HEKAYA = defineTheme({
  ...THEME,
  key: HEKAYA_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree template.
  version: 7,
  name: L("حكاية", "Hekaya"),
  description: L(
    "كتب مصوّرة: افتتاحية على لوح كحلي، رفوف في بطاقات، الأكثر طلبًا وما تجده في صفحة كل كتاب. لمكتبات الأطفال والقصص.",
    "Picture books: an opening on a navy panel, shelves as cards, the most ordered and what every book's page lists. For children's bookshops.",
  ),
  category: "books",
  style: ["playful"],
  sortOrder: 310,
  changelog: "Hekaya v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered books.
  primary: "best-sellers",
});
