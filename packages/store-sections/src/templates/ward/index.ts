/**
 * Ward (`ward`): the pharmacy & personal care niche's template (health),
 * rebuilt as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (its niche has no pack yet,
 * `NICHE_TEMPLATES` row `own`). It takes niche packs through its binds.
 * No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { THEME, WARD_KEY } from "./theme";

export { WARD_KEY };

export const WARD = defineTheme({
  ...THEME,
  key: WARD_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree look.
  version: 6,
  name: L("ورد", "Ward"),
  description: L(
    "جمال كل يوم: واجهة من ثلاث صور للوجه والجسم والشعر، أقسام دائرية، أسماء المنتجات على صورها وخطوات الطلب.",
    "Everyday beauty: a three-photo hero for face, body and hair, round category tiles, names on the product photos and how to order.",
  ),
  category: "health",
  style: ["classic", "warm"],
  sortOrder: 1030,
  changelog: "Ward v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows best sellers, as the tree look did.
  primary: "best-sellers",
});
