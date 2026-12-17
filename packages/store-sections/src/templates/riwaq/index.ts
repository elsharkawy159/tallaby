/**
 * Riwaq (`riwaq`, «رِواق»): an alternate template of the `modest-wear` niche
 * (abayas, isdals, galabeyas and kaftans, modest sets, hijabs and scarves), a
 * Liquid theme on the kit (spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md`
 * §1.3, wave W5). The niche's primary stays Sitara. No pack: its own content
 * is the niche's, with its own photos (`library-media/editions/modest-wear-riwaq/`).
 * Motion level `refined`. Its signature is the cloth board (sections/swatches.ts);
 * its frame the clothes-rail footer (sections/rail.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered and its photos are made. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { RIWAQ_KEY, THEME } from "./theme";

export { RIWAQ_KEY };

export const RIWAQ = defineTheme({
  ...THEME,
  key: RIWAQ_KEY,
  version: 1,
  name: L("رِواق", "Riwaq"),
  description: L(
    "متجر عبايات وإسدالات بألوان الحجر والدخان: شرائح لحامل الملابس والقطع المطوية والتطريز، الأقسام كفهرس بأسماء كبيرة، ولوحة أقمشة تفتح كل قماش على قسمه.",
    "An abaya and isdal shop in stone and smoke: slides of the clothes rail, folded pieces and embroidery, the categories as an index of large names, and a fabric board that opens each cloth on its category.",
  ),
  category: "fashion",
  style: ["luxe", "minimal"],
  sortOrder: 512,
  changelog: "Riwaq v1.",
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
