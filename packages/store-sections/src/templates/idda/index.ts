/**
 * Idda (`idda`, عِدّة): the tools and hardware niche's template, a Liquid
 * theme on the kit (ROADMAP F-148i, design plan
 * `docs/superpowers/specs/2026-12-16-three-new-niche-themes.md`). Native for
 * its niche: its own content is the niche, so it takes no pack.
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. Motion level `cinematic` (F-148a).
 * No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { IDDA_KEY, THEME } from "./theme";

export { IDDA_KEY };

export const IDDA = defineTheme({
  ...THEME,
  key: IDDA_KEY,
  version: 1,
  name: L("عِدّة", "Idda"),
  description: L(
    "متجر عدد وأدوات: اسم الحرفة بخط ضخم تحت صورة طاولة العمل، أقسام مصفوفة كلوحة تعليق العدد، ومنتجات بصور مربعة في شبكة متقاربة.",
    "A tools shop: the trade's name set huge under the workbench photo, categories hung like a pegboard and products on square photos in a tight grid.",
  ),
  category: "home",
  style: ["bold", "minimal"],
  sortOrder: 820,
  changelog: "Idda v1.",
  motionLevel: "cinematic",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered tools.
  primary: "best-sellers",
});
