/**
 * Tawla (`tawla`): the crochet and embroidery niche's template (a table linen
 * shop), rebuilt as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. The niche has no pack yet
 * (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { TAWLA_KEY, THEME } from "./theme";

export { TAWLA_KEY };

export const TAWLA = defineTheme({
  ...THEME,
  key: TAWLA_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree template.
  version: 6,
  name: L("طاولة", "Tawla"),
  description: L(
    "مفارش ومنسوجات: عنوان كبير بجانب صورة، أقسام بصور عريضة، الجديد وتفاصيل كل قطعة. لمتاجر المفارش والمناديل والمشغولات.",
    "Table linen and textiles: big words beside a photo, wide category photos, new in and every piece's details. For runner, napkin and needlework shops.",
  ),
  category: "handmade",
  style: ["classic", "warm"],
  sortOrder: 670,
  changelog: "Tawla v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest linen, as the tree template's rail did.
  primary: "newest",
});
