/**
 * Mawja (`mawja`): the swimwear niche's template, a Liquid theme on the kit
 * (spec `docs/superpowers/specs/2026-12-16-five-more-niche-themes.md`,
 * ROADMAP F-148i). Native for its niche (`swimwear`, no pack): its own content
 * is the niche's. Motion level `cinematic` (F-148a).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { MAWJA_KEY, THEME } from "./theme";

export { MAWJA_KEY };

export const MAWJA = defineTheme({
  ...THEME,
  key: MAWJA_KEY,
  version: 1,
  name: L("موجة", "Mawja"),
  description: L(
    "متجر ملابس بحر: البحر على الشاشة كلها، أقسام في دوائر، ومنتجات مصوّرة من أعلى على شريط بلون الرمل.",
    "A swimwear shop: the sea across the whole screen, round category tiles and flat-lay products on a sand band.",
  ),
  category: "fashion",
  style: ["minimal", "warm"],
  sortOrder: 1650,
  changelog: "Mawja v1.",
  motionLevel: "cinematic",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered pieces.
  primary: "best-sellers",
});
