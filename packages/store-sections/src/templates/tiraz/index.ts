/**
 * Tiraz (`tiraz`): an alternate template of the `menswear` niche (casual
 * shirts, polos, jackets, overshirts and chinos), a Liquid theme on the kit
 * (spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md`, ROADMAP
 * F-148i). No pack: its own content is the niche's, with its own photos
 * (`library-media/editions/menswear-tiraz/`). Motion level `refined`.
 * Its signature is the bespoke "fabric and fit" section (sections/fabric-fit.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { THEME, TIRAZ_KEY } from "./theme";

export { TIRAZ_KEY };

export const TIRAZ = defineTheme({
  ...THEME,
  key: TIRAZ_KEY,
  version: 1,
  name: L("طراز", "Tiraz"),
  description: L(
    "متجر ملابس رجالية يومية: عنوان كبير على شريط زيتي، بطاقات بإطار لصور طولية، قميص مفرود بنقاط على الياقة والكمّ والخامة، ودليل للقصّات.",
    "An everyday menswear shop: a large title on an olive band, framed cards for tall photos, a shirt laid flat with dots on the collar, cuff and cloth, and a guide to the cuts.",
  ),
  category: "fashion",
  style: ["minimal", "bold"],
  sortOrder: 505,
  changelog: "Tiraz v1.",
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
