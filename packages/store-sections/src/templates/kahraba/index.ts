/**
 * Kahraba (`kahraba`): the EV charging niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds;
 * its niche has no pack yet (`NICHE_TEMPLATES` row `own`), so its card shows
 * its own content. Its Arabic name is written with its fatha («كَهربا»): the
 * Liquid checks refuse a theme name inside its own copy, and the copy says
 * «كهربائية» (electric). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KAHRABA_KEY, THEME } from "./theme";

export { KAHRABA_KEY };

export const KAHRABA = defineTheme({
  ...THEME,
  key: KAHRABA_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree template.
  version: 7,
  name: L("كَهربا", "Kahraba"),
  description: L(
    "شحن السيارات الكهربائية: عنوان كبير بجانب صورة الشحن، أقسام بصور طويلة، خطوات للتخطيط وأسئلة شائعة. لمتاجر الشواحن والكابلات.",
    "EV charging: a big line beside a charging photo, tall photo categories, planning steps and common questions. For charger and cable shops.",
  ),
  category: "auto",
  style: ["minimal"],
  sortOrder: 980,
  changelog: "Kahraba v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered products.
  primary: "best-sellers",
});
