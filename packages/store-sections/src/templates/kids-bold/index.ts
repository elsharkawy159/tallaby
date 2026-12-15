/**
 * Farfoosh (`kids-bold`): the school supplies niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Farfoosh, as before). The school supplies
 * niche has no pack yet (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KIDS_BOLD_KEY, THEME } from "./theme";

export { KIDS_BOLD_KEY };

export const KIDS_BOLD = defineTheme({
  ...THEME,
  key: KIDS_BOLD_KEY,
  // v4 (2026-12-15): a Liquid theme on the kit; v3 was the element-tree look.
  version: 4,
  name: L("فرفوش", "Farfoosh"),
  description: L(
    "ألعاب وأدوات رسم بألوان جريئة: كولاج بثلاث صور، أقسام بصور طويلة، الأكثر طلبًا وشريط أزرق بكلمات متحركة. لمتاجر الألعاب والأدوات المدرسية.",
    "Loud, colourful toys and crafts: a three-photo collage, tall category photos, the best sellers and a cobalt band of moving words. For toy and school supply shops.",
  ),
  category: "kids",
  style: ["bold", "playful"],
  sortOrder: 1300,
  changelog: "Farfoosh v4: rebuilt as a Liquid theme on the shared kit.",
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
