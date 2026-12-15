/**
 * Wasla (`wasla`): the earbuds niche's template (its own content, no pack
 * yet), rebuilt as a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds
 * once its niche has one. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { THEME, WASLA_KEY } from "./theme";

export { WASLA_KEY };

export const WASLA = defineTheme({
  ...THEME,
  key: WASLA_KEY,
  // v4 (2026-12-15): a Liquid theme on the kit; v3 was the element-tree look.
  version: 4,
  name: L("وصلة", "Wasla"),
  description: L(
    "متجر إكسسوارات مرتب: شرائح بلوح فاتح، دوائر أقسام بعددها، بطاقات بسيطة وصور في موزاييك. لمتاجر الجرابات والشواحن والكابلات.",
    "A clean, tidy accessories store: a light panel slider, category circles with counts, plain cards and a photo mosaic. For case, charger and cable shops.",
  ),
  category: "mobile-accessories",
  style: ["minimal"],
  sortOrder: 1500,
  changelog: "Wasla v4: rebuilt as a Liquid theme on the shared kit.",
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
