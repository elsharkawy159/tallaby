/**
 * Zay (`zay`): the menswear niche's template, rebuilt as a Liquid theme on
 * the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds:
 * the `menswear` pack is its own (`NICHE_TEMPLATES`), and its gallery card
 * shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { THEME, ZAY_KEY } from "./theme";

export { ZAY_KEY };

export const ZAY = defineTheme({
  ...THEME,
  key: ZAY_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("زي", "Zay"),
  description: L(
    "أساسيات رجالية: ثلاث صور مرقّمة لطقم الأسبوع، الأقسام بخط كبير، بطاقات هادئة وصف من أربعة وعود. رمادي وكحلي.",
    "Men's essentials: three numbered photos of the weekday kit, the categories in big type, calm cards and a ruled row of four promises. Grey and navy.",
  ),
  category: "fashion",
  style: ["minimal", "classic"],
  sortOrder: 500,
  changelog: "Zay v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows this week's newest pieces, as the tree look's shelf did.
  primary: "newest",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(ZAY_KEY, "menswear", { ar: 2100, en: 2140 }),
});
