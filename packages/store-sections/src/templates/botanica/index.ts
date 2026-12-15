/**
 * Sage, formerly Botanica (`botanica`): the hair care niche's template,
 * rebuilt as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds;
 * the hair care niche has no pack yet (`NICHE_TEMPLATES` row `own`).
 * No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { BOTANICA_KEY, THEME } from "./theme";

export { BOTANICA_KEY };

export const BOTANICA = defineTheme({
  ...THEME,
  key: BOTANICA_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree look.
  version: 8,
  name: L("سيج", "Sage"),
  description: L(
    "عناية طبيعية بالشعر والجسم: صورة في قوس، أقسام دائرية، خطوات من النبتة إلى العبوة بالصور، ورسالة المتجر.",
    "Natural hair and body care: an arched hero photo, round category tiles, plant-to-bottle steps in photos and the shop's letter.",
  ),
  category: "beauty",
  style: ["warm", "minimal"],
  sortOrder: 120,
  changelog: "Sage v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows best sellers, as the tree look's did.
  primary: "best-sellers",
});
