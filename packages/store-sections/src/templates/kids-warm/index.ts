/**
 * Hodn (`kids-warm`): the pet accessories niche's template (the pets industry
 * has no template of its own yet, so it keeps the toy shop it was built as),
 * rebuilt as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds;
 * its niche has no pack yet (`NICHE_TEMPLATES` row `own`), so its card shows
 * its own content. Its Arabic name keeps its damma («حُضن»): the Liquid checks
 * refuse a theme name inside its own copy. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KIDS_WARM_KEY, THEME } from "./theme";

export { KIDS_WARM_KEY };

export const KIDS_WARM = defineTheme({
  ...THEME,
  key: KIDS_WARM_KEY,
  // v4 (2026-12-15): a Liquid theme on the kit; v3 was the element-tree template.
  version: 4,
  name: L("حُضن", "Hodn"),
  description: L(
    "متجر ألعاب بروح دافئة: دبدوب في إطار مقوّس، بطاقات أقسام، حكاية المتجر في صورة دائرية. لمتاجر الألعاب والهدايا والدباديب.",
    "A warm toy shop: a teddy bear in an arched frame, category cards and the shop’s story in a round photo. For toy, gift and teddy-bear shops.",
  ),
  category: "pets",
  style: ["warm", "playful"],
  sortOrder: 1310,
  changelog: "Hodn v4: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered toys, as the tree template did.
  primary: "best-sellers",
});
