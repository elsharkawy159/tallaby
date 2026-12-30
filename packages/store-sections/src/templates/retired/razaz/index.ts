/**
 * Razaz (`razaz`): the second alternate template of the `perfumes` niche
 * (body mists, musk and everyday scents in small and travel sizes, and gift
 * boxes), a Liquid theme on the kit (spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md`, ROADMAP F-148i).
 * No pack: its own content is the niche's, with its own photos
 * (`library-media/editions/perfumes-razaz/`). Motion level `refined`.
 * Its signature is the bespoke mood picker (sections/mood-picker.ts), with the
 * size guide (sections/size-guide.ts) and the riser footer (sections/footer.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered and its photos exist. No React here.
 */
import { L } from "../../../designs/_kit";
import { defineTheme } from "../../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { RAZAZ_KEY, THEME } from "./theme";

export { RAZAZ_KEY };

export const RAZAZ = defineTheme({
  ...THEME,
  key: RAZAZ_KEY,
  version: 1,
  name: L("رذاذ", "Razaz"),
  description: L(
    "متجر معطّرات جسم وعطور ومسك بألوان هادئة: زجاجة على قاعدة ملوّنة، الأقسام حسب المزاج مع نفحاتها، ودليل أحجام للسفر ولكل يوم وللهدايا.",
    "A body mist, perfume and musk shop in soft colours: a bottle on a pastel riser, the categories as moods with their notes, and a size guide for travel, every day and gifts.",
  ),
  category: "beauty",
  style: ["playful", "minimal"],
  // Right after Anbar (1395), the niche's first alternate.
  sortOrder: 1397,
  changelog: "Razaz v1.",
  motionLevel: "refined",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest scents.
  primary: "newest",
});
