/**
 * Nazafa (`nazafa`): the home cleaning niche's template, a Liquid theme on
 * the kit (spec `docs/superpowers/specs/2026-12-16-five-more-niche-themes.md`,
 * ROADMAP F-148i). Native for its niche (`home-cleaning`, no pack): its own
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
import { NAZAFA_KEY, THEME } from "./theme";

export { NAZAFA_KEY };

export const NAZAFA = defineTheme({
  ...THEME,
  key: NAZAFA_KEY,
  version: 1,
  name: L("نضافة", "Nazafa"),
  description: L(
    "متجر منظفات فاتح ومرتب: عرض صور غرفة بغرفة، أقسام مربعة، منتجات على بطاقات في المنتصف وقائمة سريعة للأكثر طلبًا.",
    "A light, ordered home cleaning shop: a room-by-room slideshow, square category tiles, centred product cards and a quick list of best sellers.",
  ),
  category: "home",
  style: ["minimal", "warm"],
  sortOrder: 830,
  changelog: "Nazafa v1.",
  motionLevel: "refined",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest products; the restock list beside it shows the best sellers.
  primary: "newest",
});
