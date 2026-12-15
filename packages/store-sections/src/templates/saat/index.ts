/**
 * Saat (`saat`): the watches niche's template, rebuilt as a Liquid theme on
 * the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the watches pack's shop, as before). It
 * takes niche packs through its binds (`defineTheme` registers it as an
 * edition-ready look): the `watches` pack is its own (`NICHE_TEMPLATES`), and
 * its gallery card shows it.
 *
 * The tree look's price menu (`custom.service-*`) is not carried over: no kit
 * section lists prices by hand, and a price written into a home section goes
 * stale when the seller changes the product; the products themselves show
 * their prices. Its Arabic name is written with its fatha («سَاعات»): the
 * Liquid checks refuse a theme name inside a section's settings, and the
 * watches copy says «ساعات» (watches) everywhere. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SAAT_KEY, THEME } from "./theme";

export { SAAT_KEY };

export const SAAT = defineTheme({
  ...THEME,
  key: SAAT_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree look.
  version: 8,
  name: L("سَاعات", "Saat"),
  description: L(
    "ساعات: نص على لون ميناء كحلي جنب ساعة على خلفية بيضا، أقسام في حلقات زي الإطار، وحملة للساعة الذكية فوق صفها. لمحلات الساعات العقارب والسمارت.",
    "Watches: a midnight-dial half beside a watch on a white stage, categories in bezel rings and a smartwatch campaign over its row. For analogue and smartwatch shops.",
  ),
  category: "jewelry",
  style: ["classic", "luxe"],
  sortOrder: 840,
  changelog: "Saat v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the best sellers, as the tree look did.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(SAAT_KEY, "watches", { ar: 2812, en: 2812 }),
});
