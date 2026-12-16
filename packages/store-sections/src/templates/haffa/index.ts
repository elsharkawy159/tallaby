/**
 * Haffa (`haffa`, «حافّة»): an alternate template of the pants-jeans niche for
 * jeans and trousers (slim, straight and wide-leg jeans, cargo trousers and
 * chinos), a Liquid theme on the kit with a bespoke cut chart and its own
 * selvedge footer (`sections/`; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md`, ROADMAP F-148i,
 * wave W2). The niche's primary stays Alwan (`fashion-bold`); Haffa takes no
 * pack and shows its own demo store and photos. Motion level `refined`
 * (F-148a).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { HAFFA_KEY, THEME } from "./theme";

export { HAFFA_KEY };

export const HAFFA = defineTheme({
  ...THEME,
  key: HAFFA_KEY,
  version: 1,
  name: L("حافّة", "Haffa"),
  description: L(
    "متجر جينز وبناطيل: صور مربعات تبدأ بمنتج مميز، ودليل يرسم كل قصّة بجانب منتج منها، وأزرق الجينز الفاتح مع خيط أخضر.",
    "A jeans and trousers shop: a bento hero with a featured pair, a chart that draws each cut beside a pair in it, light-wash denim with a green selvedge thread.",
  ),
  category: "fashion",
  style: ["bold", "minimal"],
  // Beside Alwan, the niche's primary (1240), before Fashion Warm (1250).
  sortOrder: 1245,
  changelog: "Haffa v1.",
  motionLevel: "refined",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest pairs.
  primary: "newest",
});
