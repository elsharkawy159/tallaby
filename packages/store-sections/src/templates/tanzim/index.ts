/**
 * Tanzim (`tanzim`): the home organisation niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the home-organisation pack's shop). It
 * takes niche packs through its binds (`defineTheme` registers it as an
 * edition-ready look): the `home-organisation` pack is its own
 * (`NICHE_TEMPLATES`), and its gallery card shows it. Its Arabic name is
 * written with its fatha («تَنظيم»): the Liquid checks refuse a theme name
 * inside a section's settings, and the pack's copy says «تنظيم». No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { TANZIM_KEY, THEME } from "./theme";

export { TANZIM_KEY };

export const TANZIM = defineTheme({
  ...THEME,
  key: TANZIM_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree template.
  version: 8,
  name: L("تَنظيم", "Tanzim"),
  description: L(
    "تنظيم البيت: لوح هادئ والمنتجات على منصة، أقسام في فهرس مرقّم، ما تذكره كل صفحة منتج وأسئلة في عمودين. لمحلات العلب والسلال والمنظّمات.",
    "Home organisation: a quiet panel with the products on a stage, a numbered category index, what every product page states and questions in two columns. For box, basket and organiser shops.",
  ),
  category: "home",
  style: ["minimal"],
  sortOrder: 680,
  changelog: "Tanzim v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered products, as the tree template did.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(TANZIM_KEY, "home-organisation", { ar: 2221, en: 2258 }),
});
