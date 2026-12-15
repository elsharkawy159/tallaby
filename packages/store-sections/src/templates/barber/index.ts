/**
 * Barber (`barber`): the men's grooming niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds:
 * the `mens-grooming` pack is its own (`NICHE_TEMPLATES`), and its gallery
 * card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { BARBER_KEY, THEME } from "./theme";

export { BARBER_KEY };

export const BARBER = defineTheme({
  ...THEME,
  key: BARBER_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("باربر", "Barber"),
  description: L(
    "عناية رجالي: واجهة منقسمة على الأخضر، أقسام بصور مربعة، لافتة عريضة وأقسام العناية في بطاقات. لمتاجر أدوات الحلاقة.",
    "Men's grooming: a split hero on green, square category cards, a wide banner and the parts of grooming as cards. For shaving tool shops.",
  ),
  category: "beauty",
  style: ["classic"],
  sortOrder: 640,
  changelog: "Barber v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest products, as the tree look did.
  primary: "newest",
});
