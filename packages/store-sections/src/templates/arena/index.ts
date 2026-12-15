/**
 * Arena (`arena`): the PC gaming niche's template, rebuilt as a Liquid theme
 * on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts (the page is light now, with
 * near-black bands: the kit's contrast rule rules out a dark page). Home,
 * pages and binds: home.ts. Demo store and own copy: demo.ts (Level Up, as
 * before). It takes niche packs through its binds: the `pc-gaming` pack is
 * its own (`NICHE_TEMPLATES`), and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { ARENA_KEY, THEME } from "./theme";

export { ARENA_KEY };

export const ARENA = defineTheme({
  ...THEME,
  key: ARENA_KEY,
  // v9 (2026-12-15): a Liquid theme on the kit; v8 was the element-tree look.
  version: 9,
  name: L("أرينا", "Arena"),
  description: L(
    "أدوات جيمنج: صورة مكتب بعرض الشاشة، أقسام بالاسم على الصورة، شريط أسود للسيت أب واشتراك باهتمامات اللاعب. لمحلات الكيبورد والماوس والسماعات.",
    "Gaming gear: a full-screen desk photo, category tiles named on the photo, a near-black setup band and a sign-up by the player's interests. For keyboard, mouse and headset shops.",
  ),
  category: "electronics",
  style: ["bold"],
  sortOrder: 80,
  changelog: "Arena v9: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered gear, as the tree look's panel rail did.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(ARENA_KEY, "pc-gaming", { ar: 1836, en: 1835 }),
});
