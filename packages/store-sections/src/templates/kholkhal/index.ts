/**
 * Kholkhal (`kholkhal`): the hair accessories niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the hair accessories pack's shop, as
 * before). It takes niche packs through its binds (`defineTheme` registers it
 * as an edition-ready look): the `hair-accessories` pack is its own
 * (`NICHE_TEMPLATES`), and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KHOLKHAL_KEY, THEME } from "./theme";

export { KHOLKHAL_KEY };

export const KHOLKHAL = defineTheme({
  ...THEME,
  key: KHOLKHAL_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree look.
  version: 6,
  name: L("خلخال", "Kholkhal"),
  description: L(
    "إكسسوارات شعر: لوحة ليلكي بصورة في قوس، أقسام بصور مربعة، جمل جاهزة تختاري بيها حسب نوع شعرك، وحملة للسكرانشي. لمحلات التوك والسكرانشي والهدايا الصغيرة.",
    "Hair accessories: a lilac panel with an arched photo, square category cards, ready-made searches by hair type and a scrunchie campaign. For clip, scrunchie and small-gift shops.",
  ),
  category: "jewelry",
  style: ["warm"],
  sortOrder: 1070,
  changelog: "Kholkhal v6: rebuilt as a Liquid theme on the shared kit.",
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
  preview: templatePreview(KHOLKHAL_KEY, "hair-accessories", { ar: 2729, en: 2729 }),
});
