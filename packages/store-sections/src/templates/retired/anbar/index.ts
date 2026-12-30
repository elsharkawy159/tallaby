/**
 * Anbar (`anbar`): an alternate template of the `perfumes` niche (perfume,
 * body mist, perfume oils, musk, oud and bakhoor), a Liquid theme on the kit
 * (spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md`, ROADMAP
 * F-148i). No pack: its own content is the niche's, with its own photos
 * (`library-media/editions/perfumes-anbar/`). Motion level `cinematic`.
 * Its signature is the bespoke scent-family board (sections/scent-board.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered and its photos exist. No React here.
 */
import { L } from "../../../designs/_kit";
import { defineTheme } from "../../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { ANBAR_KEY, THEME } from "./theme";

export { ANBAR_KEY };

export const ANBAR = defineTheme({
  ...THEME,
  key: ANBAR_KEY,
  version: 1,
  name: L("عنبر", "Anbar"),
  description: L(
    "متجر عطور وعود ومسك: عنوان كبير على شريط بلون الكهرمان، عائلات العطور في أقواس مع نفحاتها، وزجاجات على أرفف هادئة.",
    "A perfume, oud and musk shop: a large title on an amber band, the scent families in arches with their notes, and bottles on quiet shelves.",
  ),
  category: "beauty",
  style: ["luxe", "minimal"],
  // Right after Shaza (`perfumes-bold`, 1390), the niche's primary.
  sortOrder: 1395,
  changelog: "Anbar v1.",
  motionLevel: "cinematic",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest bottles.
  primary: "newest",
});
