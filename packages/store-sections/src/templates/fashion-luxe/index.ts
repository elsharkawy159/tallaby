/**
 * Hareer (`fashion-luxe`): the dresses niche's template, rebuilt as a Liquid
 * theme on the kit (plan task 8, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds
 * (`defineTheme` registers it as an edition-ready look): the `dresses` pack
 * is its own (`NICHE_TEMPLATES`), and its gallery card shows it.
 * No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { FASHION_LUXE_KEY, THEME } from "./theme";

export { FASHION_LUXE_KEY };

export const FASHION_LUXE = defineTheme({
  ...THEME,
  key: FASHION_LUXE_KEY,
  // v7 (2026-12-13): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("حرير", "Hareer"),
  description: L(
    "أزياء راقية بأسلوب المجلات: عنوان كبير بخط نسخ بجانب صورة في إطار، أقسام بصور طولية وشبكة منتجات هادئة. لبوتيكات الفساتين والأزياء الراقية.",
    "Editorial luxury fashion: a cover-size serif headline beside a framed photo, tall category tiles and a quiet product grid. For dress and premium clothing boutiques.",
  ),
  category: "fashion",
  style: ["luxe", "minimal"],
  sortOrder: 1230,
  changelog: "Hareer v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows best sellers, as the tree look did.
  primary: "best-sellers",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(FASHION_LUXE_KEY, "dresses", { ar: 2812, en: 2812 }),
});
