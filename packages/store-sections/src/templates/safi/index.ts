/**
 * Safi (`safi`): the water filters niche's template (`water-filters`, فلاتر
 * مياه; ROADMAP F-148i, spec
 * `docs/superpowers/specs/2026-12-16-five-more-niche-themes.md` "Safi"), a
 * Liquid theme on the kit, native to its niche (no pack: its own content is
 * the niche). Motion level: `calm`.
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store, photos and own copy: demo.ts. No preview yet: the card
 * screenshots are shot after it is registered. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SAFI_KEY, THEME } from "./theme";

export { SAFI_KEY };

export const SAFI = defineTheme({
  ...THEME,
  key: SAFI_KEY,
  version: 1,
  name: L("صافي", "Safi"),
  description: L(
    "متجر هادئ لفلاتر المياه: كوب ماء في لوحة على شريط أزرق فاتح، أقسام في شبكة صور، منتجات على بطاقات بسيطة وصف لشمعات الغيار.",
    "A calm water filters shop: a glass of water in a panel on a pale blue band, a photo grid of categories, products on plain cards and a row of spare cartridges.",
  ),
  category: "kitchen",
  style: ["minimal", "classic"],
  sortOrder: 695,
  changelog: "Safi v1.",
  motionLevel: "calm",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most chosen products.
  primary: "best-sellers",
});
