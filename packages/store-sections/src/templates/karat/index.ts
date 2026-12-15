/**
 * Karat (`karat`): the glasses niche's template, rebuilt as a Liquid theme on
 * the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the glasses pack's shop). It takes niche
 * packs through its binds (`defineTheme` registers it as an edition-ready
 * look): the `glasses` pack is its own (`NICHE_TEMPLATES`), and its gallery
 * card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KARAT_KEY, THEME } from "./theme";

export { KARAT_KEY };

export const KARAT = defineTheme({
  ...THEME,
  key: KARAT_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("قيراط", "Karat"),
  description: L(
    "نظارات بروح البوستر: صورة كبيرة للنظارات وعنوان ضخم تحتها، أقسام في دواير، حائط صور، وأرقام المقاس اللي تختار بيها الإطار. لمحلات النظارات.",
    "Glasses as a poster: a big photo of the frames with a huge heading under it, round category lenses, a photo wall and the size numbers you choose a frame by. For glasses shops.",
  ),
  category: "jewelry",
  style: ["bold", "playful"],
  sortOrder: 260,
  changelog: "Karat v7: rebuilt as a Liquid theme on the shared kit.",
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
  preview: templatePreview(KARAT_KEY, "glasses", { ar: 1682, en: 1694 }),
});
