/**
 * Sabat (`gifts-warm`): the handmade gifts niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. The handmade gifts niche has no pack yet
 * (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { GIFTS_WARM_KEY, THEME } from "./theme";

export { GIFTS_WARM_KEY };

export const GIFTS_WARM = defineTheme({
  ...THEME,
  key: GIFTS_WARM_KEY,
  // v4 (2026-12-15): a Liquid theme on the kit; v3 was the element-tree template.
  version: 4,
  name: L("سَبَت", "Sabat"),
  description: L(
    "هدايا ومشغولات: افتتاحية على رف كرافت، أقسام بعدد المنتجات، الأكثر طلبًا وما تجده في صفحة كل قطعة. لمتاجر الشموع والخزف والسلال والهدايا.",
    "Gifts and crafts: an opening on a kraft shelf, categories with counts, the most ordered and what every piece's page lists. For candle, pottery, basket and gift shops.",
  ),
  category: "handmade",
  style: ["warm"],
  sortOrder: 1460,
  changelog: "Sabat v4: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered pieces, as the tree template's shelf did.
  primary: "best-sellers",
});
