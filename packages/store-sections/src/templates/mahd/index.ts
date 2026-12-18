/**
 * Mahd (`mahd`): the second alternate template of the `kidswear` niche (a
 * baby and toddler clothes shop: bodysuits, rompers and sleepsuits, knitted
 * sets, swaddles and muslins, soft shoes and newborn gift sets), a Liquid
 * theme on the kit (spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md`,
 * wave W7). No pack: its own content is the niche's, with its own photos
 * (`library-media/editions/kidswear-mahd/`). Motion level `refined`.
 * Its signature is the bespoke first list (sections/first-list.ts), and it
 * closes on its own peg-rail footer (sections/footer.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { MAHD_KEY, THEME } from "./theme";

export { MAHD_KEY };

export const MAHD = defineTheme({
  ...THEME,
  key: MAHD_KEY,
  version: 1,
  name: L("مهد", "Mahd"),
  description: L(
    "متجر ملابس للمواليد والرضّع: صورة درج خشبي على لوح هادئ، وأقسام في دوائر، وقائمة القطع الأولى على ورقة مثبّتة بمشبك خشبي.",
    "A baby and toddler clothes shop: a wooden dresser on a quiet panel, kinds in rings, and a first-pieces list on a card held by a wooden peg.",
  ),
  category: "fashion",
  style: ["warm", "minimal"],
  // After the niche's primary (Fashion warm, 1250) and first alternate (Burum, 1255).
  sortOrder: 1257,
  changelog: "Mahd v1.",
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
