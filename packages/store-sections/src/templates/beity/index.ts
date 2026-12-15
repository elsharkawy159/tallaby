/**
 * Beity (`beity`): the kitchen niche's template, rebuilt as a Liquid theme on
 * the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It has no pack of its own
 * (`NICHE_TEMPLATES` names no edition): its own content fills every slot, and
 * `defineTheme` registers it as an edition-ready look, so a kitchen pack can
 * fill it later. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { BEITY_KEY, THEME } from "./theme";

export { BEITY_KEY };

export const BEITY = defineTheme({
  ...THEME,
  key: BEITY_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree template.
  version: 6,
  name: L("بيتي", "Beity"),
  description: L(
    "متجر المطبخ: ثلاث لافتات عريضة تتبدل، أقسام ببطاقات مربعة، أحدث المنتجات مع روابط الأقسام وبطاقات بما يميز المنتجات. لمحلات أدوات المطبخ والسفرة والتخزين.",
    "A kitchen shop: three wide banners that turn, square department cards, the newest products with category links and cards of what sets the range apart. For kitchen, tableware and storage shops.",
  ),
  category: "kitchen",
  style: ["classic"],
  sortOrder: 1040,
  changelog: "Beity v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  primary: "newest",
  // Gallery card screenshots of the home with its own content (apps/ecommerce/public/template-previews).
  preview: templatePreview(BEITY_KEY, null, { ar: 2070, en: 2070 }),
});
