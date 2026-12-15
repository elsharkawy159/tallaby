/**
 * Qahwa (`qahwa`): the coffee gear niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the coffee-gear pack's shop). It takes
 * niche packs through its binds (`defineTheme` registers it as an
 * edition-ready look): the `coffee-gear` pack is its own
 * (`NICHE_TEMPLATES`), and its gallery card shows it. Its Arabic name is
 * written with its fatha («قَهوة»): the Liquid checks refuse a theme name
 * inside a section's settings, and the pack's copy says «قهوة» (coffee).
 * No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { QAHWA_KEY, THEME } from "./theme";

export { QAHWA_KEY };

export const QAHWA = defineTheme({
  ...THEME,
  key: QAHWA_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree template.
  version: 8,
  name: L("قَهوة", "Qahwa"),
  description: L(
    "أدوات القهوة: عنوان كبير على لون البن مع ثلاث كلمات حول صورة صغيرة، أقسام في دوائر، ما تنظر إليه في كل أداة وصورة عريضة لركن القهوة. لمحلات الكنك والمطاحن والماكينات.",
    "Coffee gear: a big heading on the roast colour with three tags around a small photo, round category tiles, what to look at in each tool and a wide photo of the coffee corner. For coffee pot, grinder and machine shops.",
  ),
  category: "kitchen",
  style: ["warm", "bold"],
  sortOrder: 690,
  changelog: "Qahwa v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered tools.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(QAHWA_KEY, "coffee-gear", { ar: 1996, en: 1996 }),
});
