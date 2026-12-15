/**
 * Masa (`jewelry-luxe`): the gold jewelry niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the gold jewelry pack's shop). It takes
 * niche packs through its binds (`defineTheme` registers it as an
 * edition-ready look): the `gold-jewelry` pack is its own
 * (`NICHE_TEMPLATES`), and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { JEWELRY_LUXE_KEY, THEME } from "./theme";

export { JEWELRY_LUXE_KEY };

export const JEWELRY_LUXE = defineTheme({
  ...THEME,
  key: JEWELRY_LUXE_KEY,
  // v5 (2026-12-15): a Liquid theme on the kit; v4 was the element-tree look.
  version: 5,
  name: L("ماسة", "Masa"),
  description: L(
    "ذهب ومجوهرات بهدوء: الذهب في نافذة غامقة، أقسام بصور طولية، وجدول بما نذكره لكل قطعة: العيار والوزن والمصنعية والمقاس. لمحلات الذهب.",
    "Quiet gold and fine jewelry: the gold in a dark window, portrait category tiles and a ruled list of what every piece states: karat, weight, making charge and size. For gold shops.",
  ),
  category: "jewelry",
  style: ["luxe"],
  sortOrder: 1410,
  changelog: "Masa v5: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest pieces, as the tree look did.
  primary: "newest",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(JEWELRY_LUXE_KEY, "gold-jewelry", { ar: 2812, en: 2812 }),
});
