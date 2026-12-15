/**
 * Kasr (`kasr`): the women's shoes niche's template, rebuilt as a Liquid theme
 * on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the womens-shoes pack's shop, as before).
 * It takes niche packs through its binds (`defineTheme` registers it as an
 * edition-ready look): the `womens-shoes` pack is its own (`NICHE_TEMPLATES`),
 * and its gallery card shows it. Its industry is now its niche's, shoes & bags
 * (the tree look stayed under fashion while its output was guarded byte for
 * byte). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KASR_KEY, THEME } from "./theme";

export { KASR_KEY };

export const KASR = defineTheme({
  ...THEME,
  key: KASR_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree look.
  version: 8,
  name: L("قصر", "Kasr"),
  description: L(
    "أحذية حريمي: صورة كبيرة عليها بطاقة زي علبة الحذاء وجنبها حملتين، أقسام في قائمة، جدول مقاسات بالسنتيمتر وصورة واسعة للحكاية. لمحلات الكعب والفلات والصنادل والبوتات.",
    "Women's shoes: a big photo with a shoe-box ticket on its corner and two side campaigns, categories in a ruled list, a size chart in centimetres and a wide story photo. For heel, flat, sandal and boot shops.",
  ),
  category: "shoes-bags",
  style: ["luxe", "classic"],
  sortOrder: 40,
  changelog: "Kasr v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered pairs, as the tree look did.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(KASR_KEY, "womens-shoes", { ar: 2812, en: 2812 }),
});
