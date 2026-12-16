/**
 * Khayt (`khayt`): the fabrics and sewing supplies niche's template, a Liquid
 * theme on the kit (spec `docs/superpowers/specs/2026-12-16-five-more-niche-themes.md`,
 * ROADMAP F-148i). Native for its niche (`fabrics-sewing`, no pack): its own
 * content is the niche's. Motion level `refined`.
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KHAYT_KEY, THEME } from "./theme";

export { KHAYT_KEY };

export const KHAYT = defineTheme({
  ...THEME,
  key: KHAYT_KEY,
  version: 1,
  name: L("خيط", "Khayt"),
  description: L(
    "متجر أقمشة ومستلزمات خياطة: صورتان كصفحة عيّنات، الخامات بأسماء كبيرة، بطاقات بالاسم على الصورة وخطوات طلب القماش على شريط بنفسجي.",
    "A fabric and sewing supplies shop: two photos like a swatch page, the materials as large names, cards with the name on the photo and the steps to order fabric on a lavender band.",
  ),
  category: "handmade",
  style: ["minimal", "classic"],
  sortOrder: 675,
  changelog: "Khayt v1.",
  motionLevel: "refined",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest fabrics and supplies.
  primary: "newest",
});
