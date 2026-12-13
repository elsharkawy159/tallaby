/**
 * Pure (`pure`): the skincare niche's template, rebuilt as a Liquid theme on
 * the kit (plan task 9, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds
 * (`defineTheme` registers it as an edition-ready look): the `skincare` pack
 * is its own (`NICHE_TEMPLATES`), and its gallery card shows it.
 * No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { PURE_KEY, THEME } from "./theme";

export { PURE_KEY };

export const PURE = defineTheme({
  ...THEME,
  key: PURE_KEY,
  // v8 (2026-12-13): a Liquid theme on the kit; v7 was the element-tree look.
  version: 8,
  name: L("بيور", "Pure"),
  description: L(
    "عناية بالبشرة بهدوء: واجهة منقسمة بصورة كبيرة، أقسام دائرية، منتجات على صوانٍ ناعمة وروتين من أربع خطوات مرقّمة.",
    "Calm skincare: a split hero with a large photo, round category tiles, products on soft trays and a numbered four-step routine.",
  ),
  category: "beauty",
  style: ["minimal"],
  sortOrder: 90,
  changelog: "Pure v8: rebuilt as a Liquid theme on the shared kit.",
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
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(PURE_KEY, "skincare", { ar: 2736, en: 2736 }),
});
