/**
 * Atheer (`electronics-luxe`): the audio niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Atheer, as before). The audio niche has
 * no pack yet (`NICHE_TEMPLATES`: own); as a kit theme it takes one through
 * its binds once it is written. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { ELECTRONICS_LUXE_KEY, THEME } from "./theme";

export { ELECTRONICS_LUXE_KEY };

export const ELECTRONICS_LUXE = defineTheme({
  ...THEME,
  key: ELECTRONICS_LUXE_KEY,
  // v4 (2026-12-15): a Liquid theme on the kit; v3 was the element-tree template.
  version: 4,
  name: L("أثير", "Atheer"),
  description: L(
    "إلكترونيات بهدوء فاخر: فيديو لسماعة على حامل، أقسام في دوائر، بطاقات هادئة واشتراك بالمواضيع. لمتاجر السماعات والأجهزة الراقية.",
    "Quiet, premium electronics: a headphone-stand video, round category photos, calm cards and a sign-up by topic. For premium audio and gadget stores.",
  ),
  category: "electronics",
  style: ["luxe", "minimal"],
  sortOrder: 1260,
  changelog: "Atheer v4: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest devices (headphones first); the library grid under it shows the best sellers, as the tree template's grid did.
  primary: "newest",
});
