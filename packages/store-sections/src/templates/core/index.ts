/**
 * Core (`core`): the gym and fitness niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Core Gym Supply, as before). The gym and
 * fitness niche has no pack yet (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { CORE_KEY, THEME } from "./theme";

export { CORE_KEY };

export const CORE = defineTheme({
  ...THEME,
  key: CORE_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("كور", "Core"),
  description: L(
    "معدات قوة بالأسود: بداية بمربعات فيها منتج مميز، فهرس للأقسام، الأكثر طلبًا وشريط أسود عريض. لمتاجر الأوزان والحوامل والأرضيات.",
    "Strength equipment in black: a bento first screen with a featured product, an aisle index, the most ordered and a wide black band. For weight, rack and flooring shops.",
  ),
  category: "sports",
  style: ["bold", "minimal"],
  sortOrder: 340,
  changelog: "Core v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered, as the tree look's rail did.
  primary: "best-sellers",
});
