/**
 * Nabd (`sports-bold`): the sneakers niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the sneakers pack's shop, as before). It
 * takes niche packs through its binds (`defineTheme` registers it as an
 * edition-ready look): the `sneakers` pack is its own (`NICHE_TEMPLATES`),
 * and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SPORTS_BOLD_KEY, THEME } from "./theme";

export { SPORTS_BOLD_KEY };

export const SPORTS_BOLD = defineTheme({
  ...THEME,
  key: SPORTS_BOLD_KEY,
  // v5 (2026-12-15): a Liquid theme on the kit; v4 was the element-tree look.
  version: 5,
  name: L("نبض", "Nabd"),
  description: L(
    "كوتشيات: مربعات فيها الجوز كبير والمقاسات من ٣٦ لـ ٤٥، أقسام في دواير، أحدث الموديلات بروابط سريعة، وحيطة صور للتشكيلة. لمحلات الكوتشيات.",
    "Sneakers: tiles with the pair large and sizes 36 to 45, styles in rings, the newest pairs with quick links, and a photo wall of the range. For sneaker shops.",
  ),
  category: "shoes-bags",
  style: ["bold"],
  sortOrder: 1480,
  changelog: "Nabd v5: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest pairs, as the tree look did.
  primary: "newest",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(SPORTS_BOLD_KEY, "sneakers", { ar: 2812, en: 2812 }),
});
