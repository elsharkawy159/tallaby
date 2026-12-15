/**
 * Atara (`atara`): the spices and herbs niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Attar El Hay). It takes niche packs
 * through its binds: the `spices-herbs` pack is its own (`NICHE_TEMPLATES`),
 * and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { ATARA_KEY, THEME } from "./theme";

export { ATARA_KEY };

export const ATARA = defineTheme({
  ...THEME,
  key: ATARA_KEY,
  // v9 (2026-12-15): a Liquid theme on the kit; v8 was the element-tree look.
  version: 9,
  name: L("عطارة", "Atara"),
  description: L(
    "توابل وأعشاب: لوح بلون البابريكا بجوار صورة، رفوف الأقسام في فهرس مسطّر، الأكثر طلبًا في المنتصف والقصة في إطار دائري.",
    "Spices and herbs: a paprika panel beside one photo, the shelves as a ruled index, the most ordered centred and the story in a round frame.",
  ),
  category: "food",
  style: ["warm"],
  sortOrder: 730,
  changelog: "Atara v9: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered, as the tree look's list did.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(ATARA_KEY, "spices-herbs", { ar: 1769, en: 1778 }),
});
