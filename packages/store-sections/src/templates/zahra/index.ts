/**
 * Zahra (`zahra`): the fashion jewelry niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the fashion jewelry pack's shop, as
 * before). It takes niche packs through its binds (`defineTheme` registers it
 * as an edition-ready look): the `fashion-jewelry` pack is its own
 * (`NICHE_TEMPLATES`), and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { THEME, ZAHRA_KEY } from "./theme";

export { ZAHRA_KEY };

export const ZAHRA = defineTheme({
  ...THEME,
  key: ZAHRA_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("زهرة", "Zahra"),
  description: L(
    "إكسسوارات مطلية دهب وفضة: كولاج صور للقطع، أقسام بصور طولية، وقطعة من قريب في إطار دائري بين ملاحظاتها. لمحلات الإكسسوارات والهدايا.",
    "Gold-tone and silver fashion jewelry: a collage of the pieces, tall category tiles and one piece up close in a round frame between its notes. For accessories and gift shops.",
  ),
  category: "jewelry",
  style: ["warm"],
  sortOrder: 810,
  changelog: "Zahra v7: rebuilt as a Liquid theme on the shared kit.",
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
  preview: templatePreview(ZAHRA_KEY, "fashion-jewelry", { ar: 2812, en: 2812 }),
});
