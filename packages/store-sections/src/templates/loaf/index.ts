/**
 * Loaf (`loaf`): the bakery niche's template, rebuilt as a Liquid theme on
 * the kit (plan task 10, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds
 * (`defineTheme` registers it as an edition-ready look): the `bakery` pack is
 * its own (`NICHE_TEMPLATES`), and its gallery card shows it.
 * No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { LOAF_KEY, THEME } from "./theme";

export { LOAF_KEY };

export const LOAF = defineTheme({
  ...THEME,
  key: LOAF_KEY,
  // v8 (2026-12-13): a Liquid theme on the kit; v7 was the element-tree look.
  version: 8,
  name: L("لوف", "Loaf"),
  description: L(
    "مخبز دافئ: صورة الفرن بعرض الشاشة، أقسام بصور كبيرة مستديرة، منتجات على بطاقات واسعة وخطوات الطلب الأربع.",
    "A warm bakery: the oven photo full width, big round category photos, products on generous cards and the four steps to order.",
  ),
  category: "food",
  style: ["warm", "bold"],
  sortOrder: 190,
  changelog: "Loaf v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered bakes.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(LOAF_KEY, "bakery", { ar: 2543, en: 2555 }),
});
