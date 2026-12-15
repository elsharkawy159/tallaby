/**
 * Doodle (`doodle`): the stationery niche's template (a wooden toy shop),
 * rebuilt as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. The stationery niche has no pack yet
 * (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { DOODLE_KEY, THEME } from "./theme";

export { DOODLE_KEY };

export const DOODLE = defineTheme({
  ...THEME,
  key: DOODLE_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree template.
  version: 7,
  name: L("دودل", "Doodle"),
  description: L(
    "ألعاب خشبية مرحة: افتتاحية من بطاقات، أقسام في دوائر، الأكثر طلبًا ولماذا الخشب في صورة مستديرة. لمتاجر المكعبات والألعاب الخشبية.",
    "Playful wooden toys: an opening of tiles, round categories, the most ordered and why wood in a round photo. For block and wooden toy shops.",
  ),
  category: "books",
  style: ["playful"],
  sortOrder: 300,
  changelog: "Doodle v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered toys, as the tree template's bento did.
  primary: "best-sellers",
});
