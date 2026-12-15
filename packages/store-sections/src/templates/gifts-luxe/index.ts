/**
 * Wahag (`gifts-luxe`): the candles and soap niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. The candles and soap niche has no pack
 * yet (`NICHE_TEMPLATES`: own). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { GIFTS_LUXE_KEY, THEME } from "./theme";

export { GIFTS_LUXE_KEY };

export const GIFTS_LUXE = defineTheme({
  ...THEME,
  key: GIFTS_LUXE_KEY,
  // v3 (2026-12-15): a Liquid theme on the kit; v2 was the element-tree template.
  version: 3,
  name: L("وَهَج", "Wahag"),
  description: L(
    "شموع وهدايا: فيديو شموع مضاءة، أقسام في قائمة بخط رفيع، الأكثر طلبًا وحكاية التشكيلة على لوح داكن. لمتاجر الشموع والصابون والهدايا الراقية.",
    "Candles and gifts: a candlelit video, a ruled category list, the most ordered and the range on a dark panel. For candle, soap and premium gift shops.",
  ),
  category: "handmade",
  style: ["luxe"],
  sortOrder: 1440,
  changelog: "Wahag v3: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered pieces, as the tree template's carousel did.
  primary: "best-sellers",
});
