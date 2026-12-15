/**
 * Safa (`beauty-luxe`): the medical devices niche row's template (health),
 * rebuilt as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the tree look's skincare catalog: its
 * niche has no pack yet, `NICHE_TEMPLATES` row `own`). It takes niche packs
 * through its binds. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { BEAUTY_LUXE_KEY, THEME } from "./theme";

export { BEAUTY_LUXE_KEY };

export const BEAUTY_LUXE = defineTheme({
  ...THEME,
  key: BEAUTY_LUXE_KEY,
  // v4 (2026-12-15): a Liquid theme on the kit; v3 was the element-tree look.
  version: 4,
  name: L("صفا", "Safa"),
  description: L(
    "عناية بالبشرة بهدوء: صورة زجاجات بيضاء في إطار داكن، فهرس أقسام مسطّر، بطاقات طولية ونشرة حسب نوع البشرة.",
    "Quiet, clinical skincare: white bottles in a dark frame, a ruled category index, tall cards and a sign-up by skin type.",
  ),
  category: "health",
  style: ["luxe", "minimal"],
  sortOrder: 1320,
  changelog: "Safa v4: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows best sellers, as the tree look did.
  primary: "best-sellers",
});
