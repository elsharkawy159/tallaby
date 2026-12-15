/**
 * Nada (`nada`): the vitamins & supplements niche's template (health), rebuilt
 * as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the tree look's care catalog, unchanged:
 * its niche has no pack yet, `NICHE_TEMPLATES` row `own`). It takes niche
 * packs through its binds. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { NADA_KEY, THEME } from "./theme";

export { NADA_KEY };

export const NADA = defineTheme({
  ...THEME,
  key: NADA_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree look.
  version: 6,
  name: L("ندى", "Nada"),
  description: L(
    "عناية بسيطة ونظيفة: عنوان كبير بصورة صغيرة، وعود واضحة، خطوات الطلب وأسئلة في الصفحة الرئيسية.",
    "Clean, minimal care: big type with a small photo, clear promises, how to order and questions on the home page.",
  ),
  category: "health",
  style: ["minimal"],
  sortOrder: 600,
  changelog: "Nada v6: rebuilt as a Liquid theme on the shared kit.",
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
