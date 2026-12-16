/**
 * Tabkha (`tabkha`): the homemade food niche's template (`homemade-food`,
 * أكل بيتي; ROADMAP F-148i, spec
 * `docs/superpowers/specs/2026-12-16-three-new-niche-themes.md` "Tabkha"), a
 * Liquid theme on the kit, native to its niche (no pack: its own content is
 * the niche). The first template to set a motion level: `refined`.
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store, photos and own copy: demo.ts. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { TABKHA_KEY, THEME } from "./theme";

export { TABKHA_KEY };

export const TABKHA = defineTheme({
  ...THEME,
  key: TABKHA_KEY,
  version: 1,
  name: L("طبخة", "Tabkha"),
  description: L(
    "مطبخ بيتي: سفرة أطباق في أول الصفحة، قائمة أقسام كقائمة الطعام، أطباق على بطاقات هادئة وخطوات الطلب قبل الموعد بيوم.",
    "A home kitchen: a spread of dishes up top, the categories as a menu, dishes on quiet cards and the steps to order a day ahead.",
  ),
  category: "food",
  style: ["warm", "playful"],
  sortOrder: 195,
  changelog: "Tabkha v1.",
  motionLevel: "refined",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered dishes.
  primary: "best-sellers",
});
