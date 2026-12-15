/**
 * Kawetch (`tyre`): the tyres and batteries niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds;
 * its niche has no pack yet (`NICHE_TEMPLATES` row `own`), so its card shows
 * its own content. Its Arabic name is written with its kasra («إِطارات»): the
 * Liquid checks refuse a theme name inside its own copy, and the copy says
 * «إطارات» (tyres). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { THEME, TYRE_KEY } from "./theme";

export { TYRE_KEY };

export const TYRE = defineTheme({
  ...THEME,
  key: TYRE_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree template.
  version: 7,
  name: L("إِطارات", "Kawetch"),
  description: L(
    "إطارات وأدواتها: بحث بالمقاس على صورة الإطارات، أقسام بالصور، خطوات لمعرفة المقاس وملاحظة للمساعدة. لمتاجر الإطارات والبطاريات.",
    "Tyres and their kit: a size search over a tyre photo, photo categories, steps to find your size and a help note. For tyre and battery shops.",
  ),
  category: "auto",
  style: ["bold"],
  sortOrder: 960,
  changelog: "Kawetch v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered products, as the tree template did.
  primary: "best-sellers",
});
