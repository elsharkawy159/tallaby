/**
 * Fadda (`fadda`): the silver jewelry niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. Native to its niche (`NICHE_TEMPLATES`
 * names no edition): its own content fills every slot, and `defineTheme`
 * registers it as an edition-ready look, so a silver pack can fill it later.
 * Its Arabic name is written with its kasra and shadda («فِضّة»): the Liquid
 * checks refuse a theme name inside a section's settings, and the copy says
 * «فضة» (silver). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { FADDA_KEY, THEME } from "./theme";

export { FADDA_KEY };

export const FADDA = defineTheme({
  ...THEME,
  key: FADDA_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree template.
  version: 8,
  name: L("فِضّة", "Fadda"),
  description: L(
    "ستوديو فضة: عنوان كبير وخاتم واحد في إطار صغير، فهرس للأقسام، وشروط الخامة والعناية في سطور. لمحلات الفضة والخواتم.",
    "A sterling silver studio: a big heading with one ring in a small frame, a category index and the metal and care terms in ruled rows. For silver and ring shops.",
  ),
  category: "jewelry",
  style: ["luxe", "minimal"],
  sortOrder: 270,
  changelog: "Fadda v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  primary: "newest",
});
