/**
 * Madar (`sports-luxe`): the sportswear niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Its own content and demo are the sportswear pack's shop (demo.ts), and it
 * takes that pack through its binds (`NICHE_TEMPLATES`). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SPORTS_LUXE_KEY, THEME } from "./theme";

export { SPORTS_LUXE_KEY };

export const SPORTS_LUXE = defineTheme({
  ...THEME,
  key: SPORTS_LUXE_KEY,
  // v5 (2026-12-15): a Liquid theme on the kit; v4 was the element-tree look.
  version: 5,
  name: L("مدار", "Madar"),
  description: L(
    "ملابس التمرين: قماش رياضي عن قرب على لوح مستدير، أقسام بصور طويلة وعدد القطع، دليل للخامات بصورة لكل خامة واشتراك بجانب صورة. أزرق كوبالت.",
    "Training wear: a performance knit in close-up on a rounded panel, tall category photos with their piece counts, a fabric guide with a photo per fabric and a sign-up beside a photo. Cobalt blue.",
  ),
  category: "fashion",
  style: ["luxe"],
  sortOrder: 1470,
  changelog: "Madar v5: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest pieces, as the tree look did.
  primary: "newest",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(SPORTS_LUXE_KEY, "sportswear", { ar: 2812, en: 2812 }),
});
