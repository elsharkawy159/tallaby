/**
 * Duha (`duha`, «الضحى»): an alternate template of the lingerie-sleepwear
 * niche for modest pyjamas and home wear (cotton and satin pyjama sets, house
 * galabeyas, robes and kids' pyjamas), a Liquid theme on the kit with a
 * bespoke hero, a bespoke shop-by-fabric section and its own footer
 * (`sections/`; spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md`,
 * ROADMAP F-148i). The niche's primary stays Vella; Duha takes no pack and
 * shows its own demo store and photos. Motion level `refined` (F-148a).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { DUHA_KEY, THEME } from "./theme";

export { DUHA_KEY };

export const DUHA = defineTheme({
  ...THEME,
  key: DUHA_KEY,
  version: 1,
  name: L("الضحى", "Duha"),
  description: L(
    "متجر بيجامات وملابس بيت هادئ: صورة في إطار نافذة تحت ضوء ناعم، تسوّق حسب الخامة من بطاقات قطن وساتان وتريكو وكستور، وألوان ليلكي وموف.",
    "A calm pyjamas and home wear shop: a photo in a window frame under soft light, shop by fabric from cotton, satin, jersey and flannel tiles, in lilac and mauve.",
  ),
  category: "fashion",
  style: ["minimal", "luxe"],
  // Beside Vella, the niche's primary (1600), before Mawja (1650).
  sortOrder: 1610,
  changelog: "Duha v1.",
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
