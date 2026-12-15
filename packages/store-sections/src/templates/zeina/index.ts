/**
 * Zeina (`zeina`): the car interior niche's template, rebuilt as a Liquid
 * theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds;
 * its niche has no pack yet (`NICHE_TEMPLATES` row `own`), so its card shows
 * its own content. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { THEME, ZEINA_KEY } from "./theme";

export { ZEINA_KEY };

export const ZEINA = defineTheme({
  ...THEME,
  key: ZEINA_KEY,
  // v5 (2026-12-15): a Liquid theme on the kit; v4 was the element-tree template.
  version: 5,
  name: L("زينة", "Zeina"),
  description: L(
    "داخل السيارة: واجهة من مربعات بإضاءة بنفسجية، أقسام حسب المكان في دوائر، حكاية المتجر على شريط بنفسجي. لمتاجر أغطية المقاعد والإضاءة والمعطرات.",
    "Car interiors: a bento hero with violet light, areas of the car in rings and the shop’s story on a violet band. For seat cover, light and scent shops.",
  ),
  category: "auto",
  style: ["playful"],
  sortOrder: 970,
  changelog: "Zeina v5: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered pieces.
  primary: "best-sellers",
});
