/**
 * Sukoon (`yoga`): the yoga niche's template, rebuilt as a Liquid theme on
 * the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Sukoon Studio, as before). The yoga niche
 * has no pack yet (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { THEME, YOGA_KEY } from "./theme";

export { YOGA_KEY };

export const YOGA = defineTheme({
  ...THEME,
  key: YOGA_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree look.
  version: 6,
  name: L("سكون", "Sukoon"),
  description: L(
    "يوجا وبيلاتس: عنوان هادئ بجوار صورة استوديو، أقسام في سطور، الأكثر طلبًا والأدوات بالصور. لمتاجر السجادات والبلوكات والأحزمة.",
    "Yoga and pilates: a calm heading beside a studio photo, categories in rows, the most popular and the props in photos. For mat, block and strap shops.",
  ),
  category: "sports",
  style: ["minimal", "warm"],
  sortOrder: 910,
  changelog: "Sukoon v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered, as the tree look's grid did.
  primary: "best-sellers",
});
