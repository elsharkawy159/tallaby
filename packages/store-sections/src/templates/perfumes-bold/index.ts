/**
 * Shaza (`perfumes-bold`): the perfumes niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds;
 * the perfumes niche has no pack yet (`NICHE_TEMPLATES` row `own`).
 * No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { PERFUMES_BOLD_KEY, THEME } from "./theme";

export { PERFUMES_BOLD_KEY };

export const PERFUMES_BOLD = defineTheme({
  ...THEME,
  key: PERFUMES_BOLD_KEY,
  // v4 (2026-12-15): a Liquid theme on the kit; v3 was the element-tree look.
  version: 4,
  name: L("شذا", "Shaza"),
  description: L(
    "عطور جريئة: صورة داكنة بعرض الشاشة، أقسام بصور طولية، زجاجة بتفاصيل كل جزء، وكل المنتجات بأسلوب تصوير واحد.",
    "Bold fragrances: a full-screen dark photo, tall category tiles, one bottle explained part by part, and every product framed as one shoot.",
  ),
  category: "beauty",
  style: ["bold"],
  sortOrder: 1390,
  changelog: "Shaza v4: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows best sellers, as the tree look's rail did.
  primary: "best-sellers",
});
