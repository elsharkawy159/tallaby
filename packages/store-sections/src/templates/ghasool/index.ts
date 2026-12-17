/**
 * Ghasool (`ghasool`): an alternate template of the `skincare` niche for its
 * natural side (handmade soap bars, natural and pressed oils, body butters and
 * scrubs, clay masks, loofahs), a Liquid theme on the kit (spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.4, ROADMAP
 * F-148i). No pack: its own content is the niche's, with its own photos
 * (`library-media/editions/skincare-ghasool/`). Motion level `refined`.
 * Its signature is the bespoke ingredient press (sections/press.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { GHASOOL_KEY, THEME } from "./theme";

export { GHASOOL_KEY };

export const GHASOOL = defineTheme({
  ...THEME,
  key: GHASOOL_KEY,
  version: 1,
  name: L("غسول", "Ghasool"),
  description: L(
    "متجر صابون وزيوت ومقشّرات: صورة عريضة لرف التجفيف بختم ذهبي، عنوان كبير، بطاقات على رفّ بلون الطين الوردي، ومكوّنات بصور مختومة يفتح كل منها قسمه، وخطوات صنع قطعة الصابون، واسم المتجر مختوم على قطعة صابون في أسفل الصفحة.",
    "A soap, oils and scrubs shop: a wide photo of the drying rack with a gold seal, a large title, cards on a rose-clay shelf, ingredients as stamped photos that each open their category, the steps that make a soap bar, and the store's name stamped on a bar of soap in the footer.",
  ),
  category: "beauty",
  style: ["minimal", "warm"],
  // Right after Pure (90), the niche's primary.
  sortOrder: 95,
  changelog: "Ghasool v1.",
  motionLevel: "refined",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest products.
  primary: "newest",
});
