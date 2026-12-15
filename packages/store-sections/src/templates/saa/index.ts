/**
 * Saa (`saa`): the wearables niche's template (native: the niche has no pack
 * yet), rebuilt as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Saa Smart, as before). Through its binds
 * it takes a wearables pack the day one is written. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SAA_KEY, THEME } from "./theme";

export { SAA_KEY };

export const SAA = defineTheme({
  ...THEME,
  key: SAA_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree look.
  version: 6,
  name: L("ساعة", "Saa"),
  description: L(
    "ساعات ذكية: بداية بمربعات مستديرة فيها ساعة جاهزة للطلب، أقسام بصور، الأكثر طلبًا، لماذا تتسوق منا وطرق الدفع. لمحلات الساعات الذكية والأساور.",
    "Smartwatches: a bento of rounded tiles with one watch ready to order, photo categories, the most popular, why shop with us and ways to pay. For smartwatch and strap shops.",
  ),
  category: "electronics",
  style: ["bold"],
  sortOrder: 580,
  changelog: "Saa v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered models, as the tree look's pick did.
  primary: "best-sellers",
});
