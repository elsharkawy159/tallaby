/**
 * Fokhar (`fokhar`): the ceramics niche's template, rebuilt as a Liquid theme
 * on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. The ceramics niche has no pack yet
 * (`NICHE_TEMPLATES`: own). Its Arabic name is written with its marks
 * («فَخّار»): the Liquid checks refuse a theme name inside a section's
 * settings, and its copy says «فخار» (clay). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { FOKHAR_KEY, THEME } from "./theme";

export { FOKHAR_KEY };

export const FOKHAR = defineTheme({
  ...THEME,
  key: FOKHAR_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree template.
  version: 8,
  name: L("فَخّار", "Fokhar"),
  description: L(
    "خزف: افتتاحية من بطاقات، أقسام بصور طولية، الجديد، كيف يُصنع الخزف في ثلاث خطوات وجدار صور. لمتاجر الأطباق والأكواب وأطقم السفرة.",
    "Ceramics: an opening of tiles, tall category photos, new in, how ceramics are made in three steps and a photo wall. For plate, mug and dinner set shops.",
  ),
  category: "handmade",
  style: ["warm"],
  sortOrder: 660,
  changelog: "Fokhar v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest pieces, as the tree template's grid did.
  primary: "newest",
});
