/**
 * Tasfya (`tasfya`): the slippers & clogs niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the slippers-clogs pack's shop, as
 * before). It takes niche packs through its binds (`defineTheme` registers
 * it as an edition-ready look): the `slippers-clogs` pack is its own
 * (`NICHE_TEMPLATES`), and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { TASFYA_KEY, THEME } from "./theme";

export { TASFYA_KEY };

export const TASFYA = defineTheme({
  ...THEME,
  key: TASFYA_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree look.
  version: 8,
  name: L("تصفية", "Tasfya"),
  description: L(
    "شباشب وكلوج: بوستر حمام سباحة بملصق المقاسات، أقسام بصور مستديرة، أحدث الموديلات، هتلبسه فين، ووعود المتجر حوالين صورة دائرية. لمحلات الشباشب والكلوج والسلايد والشباشب البيتي.",
    "Slippers and clogs: a pool poster with a size sticker, rounded category photos, the newest pairs, where will you wear them, and the shop's promises around a round photo. For slipper, clog, slide and home-slipper shops.",
  ),
  category: "shoes-bags",
  style: ["bold"],
  sortOrder: 530,
  changelog: "Tasfya v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest pairs, as the tree look did.
  primary: "newest",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(TASFYA_KEY, "slippers-clogs", { ar: 2535, en: 2558 }),
});
