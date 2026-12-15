/**
 * Sizzle (`sizzle`): the fast food niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Sekka Grill). It takes niche packs
 * through its binds; the fast food niche has no pack yet
 * (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SIZZLE_KEY, THEME } from "./theme";

export { SIZZLE_KEY };

export const SIZZLE = defineTheme({
  ...THEME,
  key: SIZZLE_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree look.
  version: 6,
  name: L("سيزل", "Sizzle"),
  description: L(
    "برجر وشاورما وبيتزا: القائمة بخط كبير وصور صغيرة داخل العنوان، الأقسام في مربعات، كيف نُعدّ كل صنف والأسئلة.",
    "Burgers, shawarma and pizza: the menu in big type with small photos inside the headline, tiled kinds, how each is made and the questions.",
  ),
  category: "food",
  style: ["bold"],
  sortOrder: 170,
  changelog: "Sizzle v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered meals, as the tree look's grid did.
  primary: "best-sellers",
  // Gallery card screenshots of the home (apps/ecommerce/public/template-previews).
  preview: templatePreview(SIZZLE_KEY, null, { ar: 2386, en: 2459 }),
});
