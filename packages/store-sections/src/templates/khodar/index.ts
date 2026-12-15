/**
 * Khodar (`khodar`): the fresh produce niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Khodra Express). It takes niche packs
 * through its binds: the `fresh-produce` pack is its own (`NICHE_TEMPLATES`),
 * and its gallery card shows it. Its Arabic name carries a damma so it is not
 * the word «خضار» of its own copy. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KHODAR_KEY, THEME } from "./theme";

export { KHODAR_KEY };

export const KHODAR = defineTheme({
  ...THEME,
  key: KHODAR_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree look.
  version: 8,
  name: L("خُضار", "Khodar"),
  description: L(
    "خضار وفاكهة: سؤال واحد فوق مربع البحث، الأقسام في مربعات، أول قسم كاملًا والأكثر طلبًا على بطاقات بسيطة.",
    "Fresh produce: one question over the search box, square section tiles, the first section in full and the most ordered on plain cards.",
  ),
  category: "food",
  style: ["minimal"],
  sortOrder: 700,
  changelog: "Khodar v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered, as the tree look's rows did.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(KHODAR_KEY, "fresh-produce", { ar: 1767, en: 1805 }),
});
