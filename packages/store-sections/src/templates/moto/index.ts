/**
 * Moto (`moto`): the motorcycle niche's template, rebuilt as a Liquid theme on
 * the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds;
 * its niche has no pack yet (`NICHE_TEMPLATES` row `own`), so its card shows
 * its own content. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { MOTO_KEY, THEME } from "./theme";

export { MOTO_KEY };

export const MOTO = defineTheme({
  ...THEME,
  key: MOTO_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree template.
  version: 7,
  name: L("موتو", "Moto"),
  description: L(
    "أدوات ركوب الدراجات النارية: خوذة بجانب الكلام، أقسام في فهرس مسطّر، اختيارات الراكبين وأسئلة مرقّمة. لمتاجر الخوذ والقفازات والسترات.",
    "Riding gear for bikes: a helmet beside the words, categories in a ruled index, riders’ picks and numbered questions. For helmet, glove and jacket shops.",
  ),
  category: "auto",
  style: ["bold"],
  sortOrder: 380,
  changelog: "Moto v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the riders' favourites, the most ordered products.
  primary: "best-sellers",
});
