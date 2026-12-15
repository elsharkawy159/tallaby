/**
 * Garage (`garage`): the car accessories niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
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
import { GARAGE_KEY, THEME } from "./theme";

export { GARAGE_KEY };

export const GARAGE = defineTheme({
  ...THEME,
  key: GARAGE_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree template.
  version: 8,
  name: L("جراج", "Garage"),
  description: L(
    "إكسسوارات سيارات: ملصق الموسم بملصق أصفر، أقسام مرقّمة، اختيارات السائقين وكلمات كبيرة متحركة. لمتاجر الحوامل وأغطية المقاعد والعُدد.",
    "Car accessories: a season poster with a yellow sticker, numbered aisles, drivers’ picks and big moving words. For mount, seat cover and tool shops.",
  ),
  category: "auto",
  style: ["bold"],
  sortOrder: 360,
  changelog: "Garage v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the drivers' picks, the most ordered products, as the tree template did.
  primary: "best-sellers",
});
