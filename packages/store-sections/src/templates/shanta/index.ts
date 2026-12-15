/**
 * Shanta (`shanta`): the handbags niche's template, rebuilt as a Liquid theme
 * on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the handbags pack's shop, as before). It
 * takes niche packs through its binds (`defineTheme` registers it as an
 * edition-ready look): the `handbags` pack is its own (`NICHE_TEMPLATES`), and
 * its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SHANTA_KEY, THEME } from "./theme";

export { SHANTA_KEY };

export const SHANTA = defineTheme({
  ...THEME,
  key: SHANTA_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("شنطة", "Shanta"),
  description: L(
    "حقائب يد حريمي: عنوان كبير بجانب حقيبة في إطار صغير، أقسام بصور طولية، حقيبة تتعرفي على تفاصيلها بالترتيب ورسالة للموديلات الجديدة. لمحلات الشنط.",
    "Women's handbags: a big headline beside a bag in a small frame, portrait category tiles, one bag explained point by point and a letter for new styles. For handbag shops.",
  ),
  category: "shoes-bags",
  style: ["luxe"],
  sortOrder: 520,
  changelog: "Shanta v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered bags, as the tree look did.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(SHANTA_KEY, "handbags", { ar: 2812, en: 2812 }),
});
