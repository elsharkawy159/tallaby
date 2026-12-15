/**
 * Kabl (`kabl`): the chargers and cables niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Kabl Store, as before). It takes niche
 * packs through its binds: the `chargers-cables` pack is its own
 * (`NICHE_TEMPLATES`), and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KABL_KEY, THEME } from "./theme";

export { KABL_KEY };

export const KABL = defineTheme({
  ...THEME,
  key: KABL_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree look.
  version: 8,
  name: L("كابل", "Kabl"),
  description: L(
    "شواحن وكابلات: بحث بالموديل أو الوات فوق صورة عريضة، أقسام بصور، ما تذكره صفحة كل منتج وبطاقات على رف. لمحلات الشواحن والكابلات والباور بانك.",
    "Chargers and cables: a search by model or watts over a wide photo, photo category tiles, what every product page lists and shelf cards. For charger, cable and power bank shops.",
  ),
  category: "mobile-accessories",
  style: ["minimal"],
  sortOrder: 550,
  changelog: "Kabl v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered pieces, as the tree look's rows did.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(KABL_KEY, "chargers-cables", { ar: 1625, en: 1625 }),
});
