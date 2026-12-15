/**
 * Lahma (`lahma`): the meat and poultry niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (El Gazzar). It takes niche packs through
 * its binds: the `meat-poultry` pack is its own (`NICHE_TEMPLATES`), and its
 * gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { LAHMA_KEY, THEME } from "./theme";

export { LAHMA_KEY };

export const LAHMA = defineTheme({
  ...THEME,
  key: LAHMA_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree look.
  version: 8,
  name: L("لحمة", "Lahma"),
  description: L(
    "ملحمة ودواجن: لافتة حمراء بعنوان كبير، الأقسام في دوائر، دليل لأنواع القطعيات والأكثر طلبًا بالاسم فوق الصورة.",
    "A butcher's shop: a red poster with a big heading, round category photos, a guide to the cuts and the most ordered with names over the photos.",
  ),
  category: "food",
  style: ["bold"],
  sortOrder: 710,
  changelog: "Lahma v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered, as the tree look's bento did.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(LAHMA_KEY, "meat-poultry", { ar: 2351, en: 2351 }),
});
