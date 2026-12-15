/**
 * Matbakh (`matbakh`): the cookware niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the cookware pack's shop). It takes
 * niche packs through its binds (`defineTheme` registers it as an
 * edition-ready look): the `cookware` pack is its own (`NICHE_TEMPLATES`),
 * and its gallery card shows it. Its Arabic name is written with its fathas
 * («مَطبَخ»): the Liquid checks refuse a theme name inside a section's
 * settings, and the pack's copy says «مطبخ» (a kitchen). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { MATBAKH_KEY, THEME } from "./theme";

export { MATBAKH_KEY };

export const MATBAKH = defineTheme({
  ...THEME,
  key: MATBAKH_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree template.
  version: 6,
  name: L("مَطبَخ", "Matbakh"),
  description: L(
    "أدوات الطبخ: سؤال واحد فوق خانة البحث على صورة عريضة، أقسام بأسمائها على الصور، أحدث القطع وبطاقات بما يقدمه المتجر. لمحلات الحلل والطاسات والصواني.",
    "Cookware: one question over the search box on a wide photo, departments named on their photos, the newest pieces and cards of what the shop carries. For pot, pan and tray shops.",
  ),
  category: "kitchen",
  style: ["bold"],
  sortOrder: 650,
  changelog: "Matbakh v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest pieces, as the tree template's shelf did first.
  primary: "newest",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(MATBAKH_KEY, "cookware", { ar: 2424, en: 2437 }),
});
