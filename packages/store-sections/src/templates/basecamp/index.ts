/**
 * Basecamp (`basecamp`): the outdoor and camping niche's template, rebuilt as
 * a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Wadi Outdoor, as before). The outdoor and
 * camping niche has no pack yet (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { BASECAMP_KEY, THEME } from "./theme";

export { BASECAMP_KEY };

export const BASECAMP = defineTheme({
  ...THEME,
  key: BASECAMP_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree look.
  version: 8,
  name: L("بيس كامب", "Basecamp"),
  description: L(
    "تخييم ورحلات: مخيم صحراوي ليلًا يملأ الشاشة، أقسام بصور طويلة، الأكثر طلبًا وشريط أخضر داكن. لمتاجر الخيام والحقائب وأدوات الرحلات.",
    "Camping and trips: a desert camp at night filling the screen, tall category photos, the most ordered and a pine band. For tent, pack and trip gear shops.",
  ),
  category: "sports",
  style: ["warm"],
  sortOrder: 350,
  changelog: "Basecamp v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered, as the tree look's trail picks did.
  primary: "best-sellers",
});
