/**
 * Halawa (`halawa`): the oriental sweets niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Halawet Zaman). It takes niche packs
 * through its binds; the oriental sweets niche has no pack yet
 * (`NICHE_TEMPLATES`: own). Its Arabic name carries a fatha so it is not the
 * word «حلاوة» of its own copy and demo shop. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { HALAWA_KEY, THEME } from "./theme";

export { HALAWA_KEY };

export const HALAWA = defineTheme({
  ...THEME,
  key: HALAWA_KEY,
  // v5 (2026-12-15): a Liquid theme on the kit; v4 was the element-tree look.
  version: 5,
  name: L("حَلاوة", "Halawa"),
  description: L(
    "حلويات شرقية: صينية كبيرة وعليها بطاقة بالعنوان، الأصناف في دوائر، الأكثر طلبًا في المنتصف وطريقة حفظ الحلويات.",
    "Oriental sweets: a big tray photo with a paper ticket, round kinds, the most ordered centred and how to keep the sweets.",
  ),
  category: "sweets",
  style: ["classic", "warm"],
  sortOrder: 720,
  changelog: "Halawa v5: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered trays, as the tree look's grid did.
  primary: "best-sellers",
  // Gallery card screenshots of the home (apps/ecommerce/public/template-previews).
  preview: templatePreview(HALAWA_KEY, null, { ar: 1756, en: 1756 }),
});
