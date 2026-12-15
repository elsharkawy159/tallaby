/**
 * Ghorza (`ghorza`): the men's shoes niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the mens-shoes pack's shop, as before).
 * It takes niche packs through its binds (`defineTheme` registers it as an
 * edition-ready look): the `mens-shoes` pack is its own (`NICHE_TEMPLATES`),
 * and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { GHORZA_KEY, THEME } from "./theme";

export { GHORZA_KEY };

export const GHORZA = defineTheme({
  ...THEME,
  key: GHORZA_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("غُرزة", "Ghorza"),
  description: L(
    "أحذية رجالي: جزمة على مسرح غامق جنب الكلام وعليها بطاقة سعر، أقسام بصور طولية، حكاية الجلد بنقاطها وأنواع الأحذية بأسعارها. لمحلات الجزم الرجالي.",
    "Men's shoes: a shoe on a dark stage beside the copy with a price tag, tall category photos, the leather story in three points and the kinds of shoes with their prices. For men's shoe shops.",
  ),
  category: "shoes-bags",
  style: ["classic", "luxe"],
  sortOrder: 480,
  changelog: "Ghorza v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered pairs, as the tree look did.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(GHORZA_KEY, "mens-shoes", { ar: 2694, en: 2694 }),
});
