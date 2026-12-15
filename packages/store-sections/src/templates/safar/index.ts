/**
 * Safar (`safar`): the backpacks & travel niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. The niche has no pack yet
 * (`NICHE_TEMPLATES` status `own`), so the gallery card shows the theme's own
 * store; `defineTheme` still registers it as an edition-ready look, so packs
 * of its industry apply through its binds. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SAFAR_KEY, THEME } from "./theme";

export { SAFAR_KEY };

export const SAFAR = defineTheme({
  ...THEME,
  key: SAFAR_KEY,
  // v5 (2026-12-15): a Liquid theme on the kit; v4 was the element-tree template.
  version: 5,
  name: L("سفر", "Safar"),
  description: L(
    "معدات رحلات وتخييم: صورة المخيم بعرض الشاشة وعليها بحث عن المعدات، أقسام بصور مربعة، أحدث المعدات وما تحتاجه كل رحلة في ثلاث صور.",
    "Camping and trip gear: the camp photo full width with a gear search on it, square category tiles, the newest gear and what each part of a trip needs in three photos.",
  ),
  category: "shoes-bags",
  style: ["warm"],
  sortOrder: 990,
  changelog: "Safar v5: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest gear, as the tree template did.
  primary: "newest",
  // Gallery card screenshots of its own home (apps/ecommerce/public/template-previews).
  preview: templatePreview(SAFAR_KEY, null, { ar: 2498, en: 2518 }),
});
