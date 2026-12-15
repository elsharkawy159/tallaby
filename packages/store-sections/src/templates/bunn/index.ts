/**
 * Bunn (`bunn`): the coffee beans niche's template, rebuilt as a Liquid theme
 * on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Bunn Lab). It takes niche packs through
 * its binds; the coffee beans niche has no pack yet (`NICHE_TEMPLATES`:
 * own). Its Arabic name keeps its damma, so it is not the word «بن» of its
 * own copy. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { BUNN_KEY, THEME } from "./theme";

export { BUNN_KEY };

export const BUNN = defineTheme({
  ...THEME,
  key: BUNN_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("بُن", "Bunn"),
  description: L(
    "قهوة مختصة: ثلاث صور مرقمة بجوار العنوان، الأنواع في صفوف عريضة، طريقة التحضير بالأرقام وأركان حادة.",
    "Specialty coffee: three numbered photos beside the words, the kinds as big rows, a numbered brewing guide and square corners.",
  ),
  category: "sweets",
  style: ["bold"],
  sortOrder: 750,
  changelog: "Bunn v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered.
  primary: "best-sellers",
  // Gallery card screenshots of the home (apps/ecommerce/public/template-previews).
  preview: templatePreview(BUNN_KEY, null, { ar: 2813, en: 2813 }),
});
