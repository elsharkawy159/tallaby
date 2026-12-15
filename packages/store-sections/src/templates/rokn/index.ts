/**
 * Rokn (`rokn`): the decor niche's template, rebuilt as a Liquid theme on the
 * kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the decor pack's shop). It takes niche
 * packs through its binds (`defineTheme` registers it as an edition-ready
 * look): the `decor` pack is its own (`NICHE_TEMPLATES`), and its gallery
 * card shows it. Its Arabic name is written with its damma («رُكن»): the
 * Liquid checks refuse a theme name inside a section's settings, and the
 * pack's copy says «ركن» (a corner). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { ROKN_KEY, THEME } from "./theme";

export { ROKN_KEY };

export const ROKN = defineTheme({
  ...THEME,
  key: ROKN_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree template.
  version: 8,
  name: L("رُكن", "Rokn"),
  description: L(
    "ديكور البيت: ثلاث صور بتعليقات مثل قطع على رف، أقسام في دوائر، حكاية التنسيق على لون المتجر وقطع مختارة. لمحلات اللوحات والفازات والمرايا والشموع.",
    "Home decor: three captioned photos set like objects on a shelf, round category tiles, the styling story on the brand colour and chosen pieces. For wall art, vase, mirror and candle shops.",
  ),
  category: "home",
  style: ["warm", "classic"],
  sortOrder: 800,
  changelog: "Rokn v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered pieces, as the tree template did.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(ROKN_KEY, "decor", { ar: 1910, en: 1928 }),
});
