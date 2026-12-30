/**
 * Sitara (`sitara`): the modest-wear niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. The niche has no pack yet
 * (`NICHE_TEMPLATES`: native, then a new pack); a pack written for it fills
 * the theme through its binds. No React here.
 */
import { L } from "../../../designs/_kit";
import { defineTheme } from "../../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SITARA_KEY, THEME } from "./theme";

export { SITARA_KEY };

export const SITARA = defineTheme({
  ...THEME,
  key: SITARA_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree template.
  version: 6,
  name: L("سِتارة", "Sitara"),
  description: L(
    "ملابس محتشمة للنساء: صورة الموسم داخل قوس، أقسام في دوائر، الأكثر طلبًا على بطاقات بإطار وشريط للطبقات والطرح. وردي وبرقوقي.",
    "Modest womenswear: the season's photo inside an arch, categories in rings, the most loved on framed cards and a band for layers and scarves. Blush and plum.",
  ),
  category: "fashion",
  style: ["classic", "warm"],
  sortOrder: 510,
  changelog: "Sitara v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most-loved pieces, as the tree template did.
  primary: "best-sellers",
});
