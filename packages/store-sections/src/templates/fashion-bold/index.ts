/**
 * Alwan (`fashion-bold`): the pants-jeans niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Its own content and demo are the pants-jeans pack's shop (demo.ts), and it
 * takes that pack through its binds (`NICHE_TEMPLATES`). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { FASHION_BOLD_KEY, THEME } from "./theme";

export { FASHION_BOLD_KEY };

export const FASHION_BOLD = defineTheme({
  ...THEME,
  key: FASHION_BOLD_KEY,
  // v5 (2026-12-15): a Liquid theme on the kit; v4 was the element-tree look.
  version: 5,
  name: L("ألوان", "Alwan"),
  description: L(
    "جينز وبناطيل: صورة كبيرة عليها بطاقة وصورتان مرقّمتان بجانبها، بطاقات طويلة لكل قَصّة، الخامة على لوح نيلي ومقاسك في ثلاث خطوات. لمتاجر الجينز والبناطيل.",
    "Jeans and trousers: a big photo with a card on it and two numbered photos beside it, tall cards for each cut, the fabric on an indigo panel and your fit in three steps. For jeans and trouser shops.",
  ),
  category: "fashion",
  style: ["bold"],
  sortOrder: 1240,
  changelog: "Alwan v5: rebuilt as a Liquid theme on the shared kit.",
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
  preview: templatePreview(FASHION_BOLD_KEY, "pants-jeans", { ar: 2812, en: 2812 }),
});
