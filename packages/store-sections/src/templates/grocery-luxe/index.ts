/**
 * Mazaq (`grocery-luxe`): the dates and nuts niche's template (a fine
 * grocer), rebuilt as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds;
 * its niche has no pack yet (`NICHE_TEMPLATES`: own). Its Arabic name
 * carries a fatha so it is not its demo shop's name in its own copy.
 * No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { GROCERY_LUXE_KEY, THEME } from "./theme";

export { GROCERY_LUXE_KEY };

export const GROCERY_LUXE = defineTheme({
  ...THEME,
  key: GROCERY_LUXE_KEY,
  // v3 (2026-12-15): a Liquid theme on the kit; v2 was the element-tree look.
  version: 3,
  name: L("مَذاق", "Mazaq"),
  description: L(
    "بقالة فاخرة بهدوء: فيديو خضار طازج، صور أقسام طويلة، المفضّل في المنتصف وقصة المتجر في لوح هادئ. لمتاجر الأكل الراقي.",
    "A quiet fine-food store: a fresh-produce video, tall aisle photos, the favourites centred and the story on a calm panel. For gourmet grocers.",
  ),
  category: "sweets",
  style: ["luxe"],
  sortOrder: 1350,
  changelog: "Mazaq v3: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the customers' favourites, as the tree look's carousel did.
  primary: "best-sellers",
  // Gallery card screenshots of the home (apps/ecommerce/public/template-previews).
  preview: templatePreview(GROCERY_LUXE_KEY, null, { ar: 2813, en: 2813 }),
});
