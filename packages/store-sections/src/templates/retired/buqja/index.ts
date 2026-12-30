/**
 * Buqja (`buqja`): an alternate template of the `handmade-gifts` niche (gift
 * boxes and hampers, name pieces, wood and macramé decor, candles, resin
 * pieces and keychains, painted mugs), a Liquid theme on the kit (spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1). No pack: its
 * own content is the niche's, with its own photos
 * (`library-media/editions/handmade-gifts-buqja/`). Motion level `refined`.
 * Its signature is the bespoke occasion board (sections/occasions.ts), with
 * the bespoke ribbon footer (sections/footer.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered and its photos are made. No React here.
 */
import { L } from "../../../designs/_kit";
import { defineTheme } from "../../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { BUQJA_KEY, THEME } from "./theme";

export { BUQJA_KEY };

export const BUQJA = defineTheme({
  ...THEME,
  key: BUQJA_KEY,
  version: 1,
  name: L("بُقجة", "Buqja"),
  description: L(
    "متجر هدايا يدوية بألوان طاولة التغليف: شريط بنفسجي وورق كرافت، صندوق نصف مفتوح على لوح كرافت، بطاقات على رف من الكرافت، ولوحة مناسبات تربط كل مناسبة بقسمها.",
    "A handmade gifts shop in wrapping-table colours: a plum ribbon and kraft paper, a half-open box on a kraft stage, cards on a kraft shelf, and an occasion board that links each occasion to its category.",
  ),
  category: "handmade",
  style: ["warm", "luxe"],
  sortOrder: 1465,
  changelog: "Buqja v1.",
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
