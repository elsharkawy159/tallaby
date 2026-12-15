/**
 * Sabaha (`sabaha`): the fish and birds niche's template (the pets industry
 * has no template of its own yet, so it keeps the swim and beach shop it was
 * built as), rebuilt as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds;
 * its niche has no pack yet (`NICHE_TEMPLATES` row `own`), so its card shows
 * its own content. Its Arabic name is written with its kasra («سِباحة»): the
 * Liquid checks refuse a theme name inside its own copy, and the copy says
 * «سباحة» (swimming). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SABAHA_KEY, THEME } from "./theme";

export { SABAHA_KEY };

export const SABAHA = defineTheme({
  ...THEME,
  key: SABAHA_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree template.
  version: 6,
  name: L("سِباحة", "Sabaha"),
  description: L(
    "سباحة وبحر: حمام سباحة بعرض الشاشة، أقسام بالصور، رف الأكثر طلبًا وكلمات متحركة على شريط فيروزي. لمتاجر المايوهات وأدوات البحر.",
    "Swim and beach: a full-screen pool, photo categories, a shelf of best sellers and moving words on a teal band. For swimwear and beach gear shops.",
  ),
  category: "pets",
  style: ["playful"],
  sortOrder: 940,
  changelog: "Sabaha v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered products.
  primary: "best-sellers",
});
