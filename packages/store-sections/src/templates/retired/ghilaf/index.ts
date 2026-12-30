/**
 * Ghilaf (`ghilaf`): an alternate template of the `phone-cases` niche (clear,
 * silicone, printed and magnetic cases, screen and camera lens protectors,
 * straps and charms, grips and stands), a Liquid theme on the kit (spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §1.2, wave W4). No
 * pack: its own content is the niche's, with its own photos
 * (`library-media/editions/phone-cases-ghilaf/`). Motion level `refined`.
 * Its signature is the bespoke "Pick your phone" finder (sections/finder.ts);
 * its footer is its own sticker sheet (sections/footer.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered and its photos are made. No React here.
 */
import { L } from "../../../designs/_kit";
import { defineTheme } from "../../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { GHILAF_KEY, THEME } from "./theme";

export { GHILAF_KEY };

export const GHILAF = defineTheme({
  ...THEME,
  key: GHILAF_KEY,
  version: 1,
  name: L("غلاف", "Ghilaf"),
  description: L(
    "متجر جرابات وإكسسوارات للهاتف بألوان التوت والليمون: صورة عريضة عليها ملصق، أقسام في مربعات طويلة، بطاقات وردية للجرابات، ومربعات «اختر هاتفك» تربط كل شكل هاتف بقسمه.",
    "A phone case and accessories shop in berry and lemon: a wide photo with a sticker, tall category tiles, candy cards for the cases, and \"Pick your phone\" tiles that link each phone shape to its category.",
  ),
  category: "mobile-accessories",
  style: ["playful", "bold"],
  sortOrder: 65,
  changelog: "Ghilaf v1.",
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
