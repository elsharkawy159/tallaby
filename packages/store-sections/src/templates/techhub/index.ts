/**
 * TechHub (`techhub`): the mobiles niche's template (its own content, no
 * pack yet), rebuilt as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Volta Store, as before). It takes niche
 * packs through its binds once its niche has one. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { TECHHUB_KEY, THEME } from "./theme";

export { TECHHUB_KEY };

export const TECHHUB = defineTheme({
  ...THEME,
  key: TECHHUB_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree look.
  version: 6,
  name: L("تك هب", "TechHub"),
  description: L(
    "إلكترونيات حديثة: بحث في الأول، أقسام في فهرس، بطاقات في المنتصف وعلامات تجارية. لمحلات الموبايلات والأجهزة.",
    "Modern electronics: search first, departments as an index, centred cards and brands. For phone and device shops.",
  ),
  category: "electronics",
  style: ["minimal"],
  sortOrder: 50,
  changelog: "TechHub v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered devices, as the tree look's tabs led with.
  primary: "best-sellers",
});
