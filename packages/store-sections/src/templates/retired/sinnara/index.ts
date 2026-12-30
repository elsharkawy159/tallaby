/**
 * Sinnara (`sinnara`): an alternate template of the `crochet-embroidery`
 * niche (crochet bags, toys, blankets and wear, embroidered hoops and tote
 * bags, embroidery kits, yarn and hooks), a Liquid theme on the kit (spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md`, wave W6). No pack:
 * its own content is the niche's, with its own photos
 * (`library-media/editions/crochet-embroidery-sinnara/`). Motion level
 * `refined`. Its first screen is the bespoke hoop hero
 * (sections/hoop-hero.ts); its signature is the bespoke stitch board
 * (sections/stitch-board.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered and its photos are made. No React here.
 */
import { L } from "../../../designs/_kit";
import { defineTheme } from "../../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SINNARA_KEY, THEME } from "./theme";

export { SINNARA_KEY };

export const SINNARA = defineTheme({
  ...THEME,
  key: SINNARA_KEY,
  version: 1,
  name: L("صنّارة", "Sinnara"),
  description: L(
    "متجر كروشيه وتطريز على طاولة الصنعة: صورة في إطار تطريز خشبي، أقسام في حلقات، وبطاقة ألوان خيوط يكتبها التاجر بجانب سلة الخيوط.",
    "A crochet and embroidery shop on the maker's table: a photo in a wooden embroidery hoop, categories in rings, and a yarn colour card the seller fills in beside a basket of yarn.",
  ),
  category: "handmade",
  style: ["warm", "playful"],
  sortOrder: 672,
  changelog: "Sinnara v1.",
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
