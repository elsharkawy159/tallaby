/**
 * Volt (`volt`): the phone cases niche's template, rebuilt as a Liquid theme
 * on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Shahn, as before). It takes niche packs
 * through its binds: the `phone-cases` pack is its own (`NICHE_TEMPLATES`),
 * and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { THEME, VOLT_KEY } from "./theme";

export { VOLT_KEY };

export const VOLT = defineTheme({
  ...THEME,
  key: VOLT_KEY,
  // v9 (2026-12-15): a Liquid theme on the kit; v8 was the element-tree look.
  version: 9,
  name: L("فولت", "Volt"),
  description: L(
    "إكسسوارات موبايل: بداية بمربعات فيها منتج جاهز للطلب، أقسام في دوائر، بطاقات بإطار وشريط أزرق عريض. لمحلات الجرابات والشواحن والسماعات.",
    "Mobile accessories: a bento first screen with one product ready to order, round category rings, framed cards and a wide blue band. For case, charger and earbud shops.",
  ),
  category: "mobile-accessories",
  style: ["bold"],
  sortOrder: 60,
  changelog: "Volt v9: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered pieces, as the tree look's rows did (the phone-cases pack's heading says so too).
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(VOLT_KEY, "phone-cases", { ar: 1683, en: 1683 }),
});
