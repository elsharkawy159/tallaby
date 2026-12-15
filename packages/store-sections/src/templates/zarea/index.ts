/**
 * Zarea (`zarea`): the plants and garden niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. Native to its niche (`NICHE_TEMPLATES`
 * names no edition): its own content fills every slot, and `defineTheme`
 * registers it as an edition-ready look, so a plants pack can fill it later.
 * No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { THEME, ZAREA_KEY } from "./theme";

export { ZAREA_KEY };

export const ZAREA = defineTheme({
  ...THEME,
  key: ZAREA_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree template.
  version: 6,
  name: L("زرعة", "Zarea"),
  description: L(
    "نباتات وأصص: افتتاحية بمربعات ونبتة مميزة، أقسام في دوائر، العناية في أربع خطوات وصور أركان خضراء مثل الصور المطبوعة. لمحلات النباتات والأصص.",
    "Plants and pots: a bento opening with a featured plant, round category tiles, care in four steps and green corners pinned like prints. For plant and pot shops.",
  ),
  category: "home",
  style: ["warm"],
  sortOrder: 770,
  changelog: "Zarea v6: rebuilt as a Liquid theme on the shared kit.",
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
  preview: templatePreview(ZAREA_KEY, null, { ar: 2813, en: 2813 }),
});
