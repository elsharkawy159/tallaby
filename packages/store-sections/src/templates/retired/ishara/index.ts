/**
 * Ishara (`ishara`): an alternate template of the `mobiles` niche
 * (smartphones, tablets, smartwatches and a few phone accessories), a Liquid
 * theme on the kit (spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md`,
 * wave W4, ROADMAP F-148i). The niche's primary stays TechHub (`techhub`). No
 * pack: its own content is the niche's, with its own photos
 * (`library-media/editions/mobiles-ishara/`). Motion level `refined`.
 * Its signature is the bespoke spec sheet (sections/spec-sheet.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered and its photos exist. No React here.
 */
import { L } from "../../../designs/_kit";
import { defineTheme } from "../../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { ISHARA_KEY, THEME } from "./theme";

export { ISHARA_KEY };

export const ISHARA = defineTheme({
  ...THEME,
  key: ISHARA_KEY,
  version: 1,
  name: L("إشارة", "Ishara"),
  description: L(
    "متجر هواتف وأجهزة لوحية وساعات ذكية: شريط بنفسجي والهاتف على منصة، أسماء الأقسام بخط كبير، وجدول يقارن مواصفات الهواتف جنبًا إلى جنب.",
    "A phone, tablet and smartwatch shop: a violet band with the phone on a stage, the categories in large type, and a table that compares phone specs side by side.",
  ),
  category: "electronics",
  style: ["minimal", "bold"],
  // Right after TechHub (`techhub`, 50), the niche's primary.
  sortOrder: 55,
  changelog: "Ishara v1.",
  motionLevel: "refined",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest devices.
  primary: "newest",
});
