/**
 * Gheit (`grocery-warm`): the pet food niche's template (the pets industry has
 * no template of its own yet, so it keeps the farm grocer it was built as),
 * rebuilt as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds;
 * its niche has no pack yet (`NICHE_TEMPLATES` row `own`), so its card shows
 * its own content. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { GROCERY_WARM_KEY, THEME } from "./theme";

export { GROCERY_WARM_KEY };

export const GROCERY_WARM = defineTheme({
  ...THEME,
  key: GROCERY_WARM_KEY,
  // v4 (2026-12-15): a Liquid theme on the kit; v3 was the element-tree template.
  version: 4,
  name: L("غيط", "Gheit"),
  description: L(
    "بقالة دافئة بروح المزرعة: كلمات كبيرة بجانب صورة حقل، الأقسام في قائمة مسطّرة، الأكثر طلبًا وحكاية المتجر. لمتاجر الأكل البيتي والمنتجات الطبيعية.",
    "A warm farm-to-table grocer: big words beside a field photo, the aisles as a ruled list, the best sellers and the shop’s story. For home-food and natural produce stores.",
  ),
  category: "pets",
  style: ["warm"],
  sortOrder: 1370,
  changelog: "Gheit v4: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered products, as the tree template did.
  primary: "best-sellers",
});
