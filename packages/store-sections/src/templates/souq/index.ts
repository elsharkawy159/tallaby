/**
 * Souq (`souq`): the grocery niche's template, rebuilt as a Liquid theme on
 * the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Salla). It takes niche packs through its
 * binds (`defineTheme` registers it as an edition-ready look); the grocery
 * niche has no pack yet (`NICHE_TEMPLATES`: own). Its Arabic name carries a
 * damma so it is not a substring of «تسوق» in its own copy. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SOUQ_KEY, THEME } from "./theme";

export { SOUQ_KEY };

export const SOUQ = defineTheme({
  ...THEME,
  key: SOUQ_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree look.
  version: 6,
  name: L("سُوق", "Souq"),
  description: L(
    "سوبر ماركت إلكتروني: ثلاث لافتات متحركة للأقسام، الأقسام في مربعات، الأكثر طلبًا على رفوف ولافتة خضراء عريضة.",
    "An online supermarket: three moving aisle banners, square aisle tiles, the most ordered on shelf cards and a wide green banner.",
  ),
  category: "food",
  style: ["bold"],
  sortOrder: 1050,
  changelog: "Souq v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered, as the tree look's shelf did.
  primary: "best-sellers",
  // Gallery card screenshots of the home (apps/ecommerce/public/template-previews).
  preview: templatePreview(SOUQ_KEY, null, { ar: 2024, en: 2024 }),
});
