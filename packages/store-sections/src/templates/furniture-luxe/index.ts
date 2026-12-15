/**
 * Marmar (`furniture-luxe`): the furniture niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the furniture pack's shop). It takes
 * niche packs through its binds (`defineTheme` registers it as an
 * edition-ready look): the `furniture` pack is its own (`NICHE_TEMPLATES`),
 * and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { FURNITURE_LUXE_KEY, THEME } from "./theme";

export { FURNITURE_LUXE_KEY };

export const FURNITURE_LUXE = defineTheme({
  ...THEME,
  key: FURNITURE_LUXE_KEY,
  // v4 (2026-12-15): a Liquid theme on the kit; v3 was the element-tree look.
  version: 4,
  name: L("مرمر", "Marmar"),
  description: L(
    "أثاث بهدوء: غرفة كاملة تملأ أول الشاشة، أقسام الغرف بصور طويلة، حكاية المعرض وقائمة مرقّمة للغرف. لمعارض ومحلات الأثاث.",
    "Quiet furniture: one room fills the first screen, the rooms on tall photos, the showroom story and a numbered list of the rooms. For furniture shops and showrooms.",
  ),
  category: "home",
  style: ["luxe"],
  sortOrder: 1200,
  changelog: "Marmar v4: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered pieces, as the tree look did.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(FURNITURE_LUXE_KEY, "furniture", { ar: 2813, en: 2813 }),
});
