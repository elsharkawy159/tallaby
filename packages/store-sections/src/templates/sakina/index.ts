/**
 * Sakina (`sakina`): the prayer essentials niche's template, a Liquid theme
 * on the kit (spec `docs/superpowers/specs/2026-12-16-three-new-niche-themes.md`,
 * ROADMAP F-148i). Native for its niche (`prayer-essentials`, no pack): its
 * own content is the niche's. The first themes to set a motion level
 * (F-148a): `refined`.
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SAKINA_KEY, THEME } from "./theme";

export { SAKINA_KEY };

export const SAKINA = defineTheme({
  ...THEME,
  key: SAKINA_KEY,
  version: 1,
  name: L("سكينة", "Sakina"),
  description: L(
    "متجر هادئ لمستلزمات الصلاة: صورة في نافذة مقوّسة، أقسام في دوائر، منتجات على بطاقات بإطار وشريط أخضر لأطقم الهدايا.",
    "A calm prayer essentials shop: a photo in an arched window, round category tiles, products on framed cards and an emerald band for gift sets.",
  ),
  category: "home",
  style: ["luxe", "minimal"],
  sortOrder: 815,
  changelog: "Sakina v1.",
  motionLevel: "refined",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most chosen products.
  primary: "best-sellers",
});
