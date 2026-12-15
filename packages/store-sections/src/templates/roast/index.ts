/**
 * Roast (`roast`): a coffee roaster's template (its niche row is
 * chocolate-cakes, `NICHE_TEMPLATES`), rebuilt as a Liquid theme on the kit
 * (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Bunn House, as before). It takes niche
 * packs through its binds; its niche has no pack yet. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { ROAST_KEY, THEME } from "./theme";

export { ROAST_KEY };

export const ROAST = defineTheme({
  ...THEME,
  key: ROAST_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree look.
  version: 8,
  name: L("روست", "Roast"),
  description: L(
    "محمصة بن: صورة المحمصة بعرض الشاشة، أنواع البن في دوائر، الأكثر طلبًا على رفوف وخطوات اختيار القهوة.",
    "A coffee roaster: the roaster photo full screen, ringed coffee kinds, the most ordered on shelf cards and the steps to choose a coffee.",
  ),
  category: "sweets",
  style: ["warm"],
  sortOrder: 200,
  changelog: "Roast v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered coffees, as the tree look's rail did.
  primary: "best-sellers",
  // Gallery card screenshots of the home (apps/ecommerce/public/template-previews).
  preview: templatePreview(ROAST_KEY, null, { ar: 2566, en: 2605 }),
});
