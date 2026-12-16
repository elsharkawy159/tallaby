/**
 * Burum (`burum`, «برعم»): an alternate template of the kidswear niche
 * (children's and baby clothes: sets, pyjamas, dresses, T-shirts and school
 * clothes), a Liquid theme on the kit with a bespoke age strip and its own
 * footer (`sections/`; spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md`,
 * ROADMAP F-148i). The niche's primary stays Fashion warm; Burum takes no pack
 * and shows its own demo store and photos. Motion level `refined` (F-148a).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { BURUM_KEY, THEME } from "./theme";

export { BURUM_KEY };

export const BURUM = defineTheme({
  ...THEME,
  key: BURUM_KEY,
  version: 1,
  name: L("برعم", "Burum"),
  description: L(
    "متجر ملابس أطفال هادئ: عنوان كبير بصور صغيرة داخله، تسوّق حسب العمر في بطاقات بألوان هادئة، ومنتجات على رفوف بلون الزبدة.",
    "A calm kids' clothing shop: a big headline with small photos inside it, shop by age on soft coloured tiles and products on butter shelves.",
  ),
  category: "fashion",
  style: ["minimal", "playful"],
  sortOrder: 1255,
  changelog: "Burum v1.",
  motionLevel: "refined",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest pieces.
  primary: "newest",
});
