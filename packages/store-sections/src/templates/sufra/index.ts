/**
 * Sufra (`sufra`): the tableware niche's template, rebuilt as a Liquid theme
 * on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the tableware pack's shop). It takes
 * niche packs through its binds (`defineTheme` registers it as an
 * edition-ready look): the `tableware` pack is its own (`NICHE_TEMPLATES`),
 * and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SUFRA_KEY, THEME } from "./theme";

export { SUFRA_KEY };

export const SUFRA = defineTheme({
  ...THEME,
  key: SUFRA_KEY,
  // v9 (2026-12-15): a Liquid theme on the kit; v8 was the element-tree template.
  version: 9,
  name: L("سفرة", "Sufra"),
  description: L(
    "أدوات المائدة: مائدة مجهّزة تملأ نصف الشاشة على لون أخضر، أقسام بصور طولية، صورة دائرية للحكاية وأسئلة شائعة. لمحلات الأطباق والأكواب وأطقم الشاي.",
    "Tableware: a laid table fills half the screen beside a green band, portrait category tiles, a round story photo and common questions. For plate, glass and tea set shops.",
  ),
  category: "kitchen",
  style: ["classic", "warm"],
  sortOrder: 410,
  changelog: "Sufra v9: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered pieces: the set people pick.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(SUFRA_KEY, "tableware", { ar: 2813, en: 2813 }),
});
