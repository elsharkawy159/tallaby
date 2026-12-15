/**
 * Garagy (`garagy`): the car care niche's template, rebuilt as a Liquid theme
 * on the kit (ROADMAP F-146h, spec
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
import { GARAGY_KEY, THEME } from "./theme";

export { GARAGY_KEY };

export const GARAGY = defineTheme({
  ...THEME,
  key: GARAGY_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree template.
  version: 6,
  name: L("جراجي", "Garagy"),
  description: L(
    "عناية السيارة: لوحة نيلية برغوة الغسيل، أقسام في دوائر، منتجات الغسيل أولًا وخطوات الطلب. لمتاجر منتجات الغسيل والتلميع.",
    "Car care: an indigo panel with wash foam, round category chips, the wash products first and how to order. For wash and polish shops.",
  ),
  category: "auto",
  style: ["minimal"],
  sortOrder: 1000,
  changelog: "Garagy v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered products, as the tree template's grid did.
  primary: "best-sellers",
});
