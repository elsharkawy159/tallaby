/**
 * Liwan (`liwan`): the third alternate template of the `menswear` niche
 * (traditional menswear: galabeyas in the Egyptian and the Gulf cut, kaftans,
 * linen sets, shawls, caps, and leather sandals and slippers, for Friday, Eid
 * and the season), a Liquid theme on the kit (spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md`). No pack: its
 * own content is the niche's, with its own photos
 * (`library-media/editions/menswear-liwan/`). Motion level `refined`.
 * Its signatures are the bespoke season board (sections/seasons.ts) and the
 * cut and cloth guide (sections/cut-guide.ts), and it closes on its own
 * lattice footer (sections/footer.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { LIWAN_KEY, THEME } from "./theme";

export { LIWAN_KEY };

export const LIWAN = defineTheme({
  ...THEME,
  key: LIWAN_KEY,
  version: 1,
  name: L("ليوان", "Liwan"),
  description: L(
    "متجر ملابس رجالية تقليدية: صورة في قوس على لون نحاسي، جلابيات كاملة في بطاقات بإطار، لوحة للجمعة والعيد والصيف والشتاء، ودليل للقَصّات والأقمشة.",
    "A traditional menswear shop: a photo in an arch on a brass panel, galabeyas shown whole in framed cards, a board for Friday, Eid, summer and winter, and a guide to the cuts and cloths.",
  ),
  category: "fashion",
  style: ["classic", "warm"],
  sortOrder: 507,
  changelog: "Liwan v1.",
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
