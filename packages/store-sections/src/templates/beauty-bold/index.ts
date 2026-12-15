/**
 * Bombi (`beauty-bold`): the makeup niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds;
 * the makeup niche has no pack yet (`NICHE_TEMPLATES` row `own`), so its card
 * shows its own content. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { BEAUTY_BOLD_KEY, THEME } from "./theme";

export { BEAUTY_BOLD_KEY };

export const BEAUTY_BOLD = defineTheme({
  ...THEME,
  key: BEAUTY_BOLD_KEY,
  // v4 (2026-12-15): a Liquid theme on the kit; v3 was the element-tree look.
  version: 4,
  name: L("بمبي", "Bombi"),
  description: L(
    "مكياج بألوان جريئة: واجهة من ثلاث صور، أقسام بخط كبير، شريط وردي وكلمات متحركة. لمتاجر المكياج والجمال.",
    "Bold-colour makeup: a three-photo collage hero, big-type categories, a pink band and moving words. For makeup and beauty stores.",
  ),
  category: "beauty",
  style: ["bold"],
  sortOrder: 1330,
  changelog: "Bombi v4: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows best sellers, as the tree look's tabbed shelf did.
  primary: "best-sellers",
});
