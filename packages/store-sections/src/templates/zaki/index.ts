/**
 * Zaki (`zaki`): the lighting and smart home niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Beit Zaki, as before). It takes niche
 * packs through its binds: the `lighting-smart-home` pack (its Nawwara shop)
 * is its own (`NICHE_TEMPLATES`), and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { THEME, ZAKI_KEY } from "./theme";

export { ZAKI_KEY };

export const ZAKI = defineTheme({
  ...THEME,
  key: ZAKI_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree look.
  version: 8,
  name: L("زكي", "Zaki"),
  description: L(
    "البيت الذكي والإضاءة: صورة الغرفة في إطار بجانب الكلام، أقسام في فهرس، ما نذكره لكل جهاز وأسئلة مجاوبة في الرئيسية. لمتاجر الأجهزة الذكية والإضاءة.",
    "Smart home and lighting: the room photo framed beside the words, categories as an index, what we list for every device and questions answered on the home. For smart device and lighting shops.",
  ),
  category: "electronics",
  style: ["minimal"],
  sortOrder: 570,
  changelog: "Zaki v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows four featured devices, as the tree look did.
  primary: "featured",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(ZAKI_KEY, "lighting-smart-home", { ar: 2508, en: 2519 }),
});
